import { isPlainObject, pluggedBlockId } from '@rbs/plugin-api';
import type { BlockId, HeadlessRender, PlainValue, Project } from '@rbs/plugin-api';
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
type HeardHit = { at: number; drum: string };

/** What one run of a project does. */
export type Played = {
  notes: HeardNote[];
  hits: HeardHit[];
  shapes: Shape[];
  background: Rgb | undefined;
  // How long a whole note lasts, by the middle one of the notes played, or nothing when none is.
  wholeNote: number | undefined;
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
  events: { block: string; slots: string; played: Played }[];
};

function bookingsNamed<Data>({ bookings }: HeadlessRender, name: string): Data[] {
  // A checked boundary: only the plugin that owns a name can record it, always in this shape.
  return bookings.filter((booking) => booking.name === name).map(({ data }) => data as Data);
}

function messagesNamed({ messages }: HeadlessRender, name: string) {
  return messages
    .filter((message) => message.name === name)
    .map(({ data }) => (isPlainObject(data) ? data : {}));
}

function readText(value: PlainValue | undefined): string {
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function readFractionText(value: PlainValue | undefined): number {
  const [top = 0, bottom = 1] = readText(value).split('/').map(Number);
  return top / bottom;
}

function readWholeNote(render: HeadlessRender): number | undefined {
  const lengths = messagesNamed(render, 'music.notePlayed')
    .map(({ length, noteValue }) => Number(length) / readFractionText(noteValue))
    .filter((seconds) => Number.isFinite(seconds) && seconds > 0)
    .toSorted((first, second) => first - second);
  return lengths[Math.floor(lengths.length / 2)];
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
    wholeNote: readWholeNote(render),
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
  const { stacks, blocks } = project;
  const isOwn = (stack: Project['stacks'][number]) => stack.top === top;
  const started = { ...blocks[top], name: 'logic.start', slots: {} };
  return {
    ...project,
    stacks: [...stacks.filter((stack) => !isOwn(stack)), ...stacks.filter(isOwn)],
    blocks: { ...blocks, [top]: started },
  };
}

// What is in `all` and not in `known`: each known thing takes away one like it.
function takeAway<Thing>(all: readonly Thing[], known: readonly Thing[]): Thing[] {
  const left = Map.groupBy(known, (thing) => JSON.stringify(thing));
  return all.filter((thing) => left.get(JSON.stringify(thing))?.pop() === undefined);
}

function whatIsAdded(withEvent: Played, without: Played): Played {
  return {
    ...withEvent,
    notes: takeAway(withEvent.notes, without.notes),
    hits: takeAway(withEvent.hits, without.hits),
    shapes: takeAway(withEvent.shapes, without.shapes),
    printed: takeAway(withEvent.printed, without.printed),
    ranBlocks: takeAway(withEvent.ranBlocks, without.ranBlocks),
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
    const slots = JSON.stringify(Object.values(block.slots ?? {}));
    events.push({ block: block.name, slots, played: whatIsAdded(withEvent, played) });
  }
  return { ...played, project, events };
}
