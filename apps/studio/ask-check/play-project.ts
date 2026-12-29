import { isPlainObject, pluggedBlockId } from '@rbs/plugin-api';
import type { BlockId, HeadlessRender, PlainValue, Project, SentMessage } from '@rbs/plugin-api';
import type { HitBooking, NoteBooking } from '../../../plugins/sound/services';
import type { StageColor, StageDrawing, StageService } from '../../../plugins/stage/services';
import type { TestBase } from '../tests/test-base';
import { findTrigger } from './open-studio';
import { joinLines } from './shapes';
import type { Rgb, Shape } from './shapes';

// Long enough for a whole song, and a program with forever is cut here.
const PLAY_SECONDS = 180;
const A4_HZ = 440;
const A4_KEY = 69;

/** A note as heard. `pitch` counts semitones, with middle C at 60. */
export type HeardNote = {
  at: number;
  length: number;
  pitch: number;
  instrument: string;
  volume: number;
  // The run that played it, since two can play the same instrument.
  thread: string;
};

/** A drum or another sound with no pitch, by its full name, like `drums.kick`. */
export type HeardHit = { at: number; drum: string };

/** What one run of a project does. */
export type Played = {
  notes: HeardNote[];
  hits: HeardHit[];
  shapes: Shape[];
  background: Rgb | undefined;
  // How long a whole note lasts, for each note played, so a check can work out the speed.
  wholeNoteSeconds: number[];
  // Each meter set, like `3/4`.
  meters: string[];
  printed: string[];
  // The full names of the blocks that ran, once for each time, with the value blocks plugged into them.
  ranBlocks: string[];
  // The blocks that failed, each with its error code.
  failures: string[];
};

/** A project with its run, and what each stack that waits for an event, like a key, adds to it when the event comes. */
export type PlayedProject = Played & {
  project: Project;
  events: { block: string; slots: Record<string, unknown>; played: Played }[];
};

function bookingsNamed<Data>(render: HeadlessRender, name: string): Data[] {
  // A checked boundary: only the plugin that owns a name can record it, always in this shape.
  return render.bookings
    .filter((booking) => booking.name === name)
    .map((booking) => booking.data as Data);
}

function dataOf(message: SentMessage) {
  return isPlainObject(message.data) ? message.data : {};
}

function readText(value: PlainValue | undefined): string {
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function messagesNamed(render: HeadlessRender, name: string) {
  return render.messages.filter((message) => message.name === name).map(dataOf);
}

function readFractionText(value: PlainValue | undefined): number {
  const [top, bottom = 1] = readText(value).split('/').map(Number);
  return (top ?? 0) / bottom;
}

function wholeNoteSeconds(render: HeadlessRender): number[] {
  return messagesNamed(render, 'music.notePlayed')
    .map(({ length, noteValue }) => Number(length) / readFractionText(noteValue))
    .filter((seconds) => Number.isFinite(seconds) && seconds > 0);
}

function readShapes(render: HeadlessRender, colorOf: (color: StageColor) => Rgb): Shape[] {
  const drawings = render.bookings.flatMap(({ name, runTime, data }) =>
    // A checked boundary, as in `bookingsNamed`.
    name === 'stage.drawing' ? [{ at: runTime, drawing: data as StageDrawing }] : [],
  );
  // Only what is still there at the end counts, so a clear takes away what came before it.
  const lastClear = drawings.findLastIndex(({ drawing }) => drawing.kind === 'clear');
  return joinLines(drawings.slice(lastClear + 1), colorOf);
}

function pluggedIn(project: Project, id: BlockId): BlockId[] {
  const slots = Object.values(project.blocks[id]?.slots ?? {});
  const plugged = slots.map(pluggedBlockId).filter((inner) => inner !== undefined);
  return plugged.flatMap((inner) => [inner, ...pluggedIn(project, inner)]);
}

function readPlayed(project: Project, render: HeadlessRender, stage: StageService): Played {
  const colorOf = (color: StageColor): Rgb => {
    const { red, green, blue } = stage.colorToRgb(color);
    return [red, green, blue];
  };
  const ran = (render.blockTimes ?? []).map(({ block }) => block);
  const nameOf = (id: PlainValue | undefined) => project.blocks[readText(id)]?.name ?? '';
  const background = bookingsNamed<StageColor>(render, 'stage.background').at(-1);
  return {
    notes: bookingsNamed<NoteBooking>(render, 'sound.note')
      .filter(({ volume }) => volume > 0)
      .map(({ at, length, hz, instrument, volume, channel }) => ({
        ...{ at, length, instrument, volume },
        thread: channel.split('/')[0] ?? '',
        pitch: A4_KEY + 12 * Math.log2(hz / A4_HZ),
      })),
    hits: bookingsNamed<HitBooking>(render, 'sound.hit')
      .filter(({ volume }) => volume > 0)
      .map(({ at, instrument }) => ({ at, drum: instrument })),
    shapes: readShapes(render, colorOf),
    background: background && colorOf(background),
    wholeNoteSeconds: wholeNoteSeconds(render),
    meters: messagesNamed(render, 'music.meterChanged').map(
      ({ beatsPerBar, beatValue }) => `${readText(beatsPerBar)}/${1 / readFractionText(beatValue)}`,
    ),
    printed: messagesNamed(render, 'logic.printed').map(({ text }) => readText(text)),
    ranBlocks: ran.flatMap((id) => [id, ...pluggedIn(project, id)]).map(nameOf),
    failures: messagesNamed(render, 'run.blockFailed').map(
      ({ block, code }) => `${nameOf(block)} (${readText(code)})`,
    ),
  };
}

async function play(base: TestBase, project: Project): Promise<Played> {
  const api = base.kernel.apiFor('turtle');
  const render = await api.engine.renderHeadless(project, {
    seed: 1,
    maxTime: PLAY_SECONDS,
    timeBlocks: Object.keys(project.blocks),
  });
  return readPlayed(project, render, api.services.get<StageService>('stage'));
}

// The project with this stack started by Play too, after every other stack, so the boxes they set are there.
function startingToo(project: Project, top: BlockId): Project {
  const block = project.blocks[top];
  const isThisStack = (stack: Project['stacks'][number]) => stack.top === top;
  return {
    ...project,
    stacks: project.stacks.toSorted(
      (first, second) => Number(isThisStack(first)) - Number(isThisStack(second)),
    ),
    blocks: { ...project.blocks, [top]: { ...block, name: 'logic.start', slots: {} } },
  };
}

// What is in `all` and not in `known`: each known thing takes away one like it.
function takeAway<Thing>(
  all: readonly Thing[],
  known: readonly Thing[],
  keyOf: (thing: Thing) => string,
): Thing[] {
  const left = new Map<string, number>();
  for (const thing of known) left.set(keyOf(thing), (left.get(keyOf(thing)) ?? 0) + 1);
  return all.filter((thing) => {
    const count = left.get(keyOf(thing)) ?? 0;
    left.set(keyOf(thing), count - 1);
    return count <= 0;
  });
}

function whatIsAdded(withEvent: Played, without: Played): Played {
  const byText = (text: string) => text;
  return {
    ...withEvent,
    notes: takeAway(withEvent.notes, without.notes, ({ at, pitch }) => `${at} ${pitch}`),
    hits: takeAway(withEvent.hits, without.hits, ({ at, drum }) => `${at} ${drum}`),
    shapes: takeAway(withEvent.shapes, without.shapes, ({ at, points }) =>
      JSON.stringify([at, points]),
    ),
    printed: takeAway(withEvent.printed, without.printed, byText),
    ranBlocks: takeAway(withEvent.ranBlocks, without.ranBlocks, byText),
  };
}

/** Plays a project with no screen, and each of its stacks that waits for an event. */
export async function playProject(base: TestBase, project: Project): Promise<PlayedProject> {
  const played = await play(base, project);
  const events: PlayedProject['events'] = [];
  for (const { top } of project.stacks) {
    const block = project.blocks[top];
    // An action's or a tool's trigger is a word: only an event's names a message.
    if (block === undefined || typeof findTrigger(base, block.name) !== 'object') continue;
    const withEvent = await play(base, startingToo(project, top));
    const slots = { ...block.slots };
    events.push({ block: block.name, slots, played: whatIsAdded(withEvent, played) });
  }
  return { ...played, project, events };
}
