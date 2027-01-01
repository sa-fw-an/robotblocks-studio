import type { PluginApi } from '@rbs/plugin-api';
import { addNote } from '../add-note';
import type { RollSpot } from '../add-note';
import { editDrum } from '../edit-drum';
import { stepNoteLength, stretchNoteLength } from '../edit-length';
import { editPitch } from '../edit-pitch';
import { toggleTie } from '../edit-tie';
import { toggleTuplet } from '../edit-tuplet';
import { countPlays } from '../live-score';
import { ROW_PIXELS } from '../piano-roll-plan';
import type { ScoreKeeper } from '../score-keeper';
import { STEP_PIXELS } from '../staff-layout';
import { timeAt, timeX } from '../timeline';
import type { Timeline } from '../timeline';
import type { NoteDrop } from './use-note-drag';
import { NOTE } from './use-note-keys';

// How far a head moves for one step: a step of the staff, or a row of the piano roll.
const PIXELS_PER_STEP: Record<string, number> = {
  pitch: STEP_PIXELS,
  'roll-pitch': ROW_PIXELS,
  drum: STEP_PIXELS,
};
const UP_DOWN_KEYS: Record<string, number> = { ArrowUp: 1, ArrowDown: -1 };
const LENGTH_KEYS: Record<string, 1 | -1> = { 'Shift+ArrowRight': 1, 'Shift+ArrowLeft': -1 };

// A pitch moves by written steps; a drum moves to another drum's line.
function moveUpOrDown(
  api: PluginApi,
  keeper: ScoreKeeper,
  note: Element,
  steps: number,
): string | undefined {
  const block = note.getAttribute('data-block') ?? '';
  if (note.getAttribute('data-edit') === 'drum') return editDrum(api, keeper, block, steps);
  return editPitch(api, keeper, block, steps);
}

/** What letting go of a dragged note changes, as the words to show; undefined when it changes nothing. */
export function dropEdit(
  api: PluginApi,
  keeper: ScoreKeeper,
  drop: NoteDrop,
  timeline: Timeline,
): string | undefined {
  if (drop.edit === 'length') {
    const noteBlock = drop.note.getAttribute('data-note') ?? '';
    const end = Number(drop.note.getAttribute('data-end'));
    const droppedAt = timeAt(timeline, timeX(timeline, end) + drop.dx);
    return stretchNoteLength(api, keeper, noteBlock, droppedAt - end);
  }
  const pixels = PIXELS_PER_STEP[drop.edit];
  if (pixels === undefined) return undefined;
  // Up the screen is up.
  const steps = Math.round(-drop.dy / pixels);
  return steps === 0 ? undefined : moveUpOrDown(api, keeper, drop.note, steps);
}

// Insert on a piano-roll bar adds a note of its row just after it, as a click just after it does.
function rollSpotOfNote(note: Element): RollSpot | undefined {
  const roll = note.closest('[data-roll-thread]');
  const key = note.getAttribute('data-key');
  if (roll === null || key === null) return undefined;
  const time = Number(note.getAttribute('data-start'));
  return { thread: Number(roll.getAttribute('data-roll-thread')), key: Number(key), time };
}

/** How many notes a tuplet takes: each count has a digit key and a button. */
export const TUPLET_COUNTS = [2, 3, 4, 5, 6, 7, 8, 9];

function tupletCountOf(key: string): number | undefined {
  return TUPLET_COUNTS.find((count) => String(count) === key);
}

/** Whether `keyEdit` can change a picked note by this key. */
export function isEditKey(key: string): boolean {
  if (key === 't' || key === 'Insert' || tupletCountOf(key) !== undefined) return true;
  return UP_DOWN_KEYS[key] !== undefined || LENGTH_KEYS[key] !== undefined;
}

// T ties a picked note to the next one, or unties it; a digit makes a tuplet from it, or unmakes it.
function holderEdit(
  api: PluginApi,
  keeper: ScoreKeeper,
  note: Element,
  key: string,
): string | undefined {
  const noteBlock = note.getAttribute('data-note');
  if (noteBlock === null) return undefined;
  const at = Number(note.getAttribute('data-start'));
  if (key === 't') return toggleTie(api, keeper, noteBlock, at);
  const count = tupletCountOf(key);
  return count === undefined ? undefined : toggleTuplet(api, keeper, { noteBlock, at }, count);
}

/** What a key, like `ArrowUp` or `Shift+ArrowLeft`, changes on a picked note, as the words to show; undefined when it changes nothing there. */
export function keyEdit(
  api: PluginApi,
  keeper: ScoreKeeper,
  note: Element,
  key: string,
): string | undefined {
  const spot = key === 'Insert' ? rollSpotOfNote(note) : undefined;
  if (spot !== undefined) return addNote(api, keeper, spot);
  const held = holderEdit(api, keeper, note, key);
  if (held !== undefined) return held;
  const noteBlock = note.getAttribute('data-note');
  const direction = LENGTH_KEYS[key];
  if (direction !== undefined && noteBlock !== null) {
    return stepNoteLength(api, keeper, noteBlock, direction);
  }
  const edit = note.getAttribute('data-edit');
  const steps = UP_DOWN_KEYS[key];
  if (steps === undefined || edit === null || PIXELS_PER_STEP[edit] === undefined) return undefined;
  return moveUpOrDown(api, keeper, note, steps);
}

/** "Changes all 4 places this block plays" when a note's block played more than once in this run; undefined when it played once. */
export function repeatWords(
  api: PluginApi,
  keeper: ScoreKeeper,
  note: Element,
): string | undefined {
  const count = countPlays(keeper.score, note.getAttribute('data-block') ?? '');
  if (count <= 1) return undefined;
  return api.text.find('edit.changesAll').replace('{count}', String(count));
}

/** The empty spot of a piano roll under the pointer: its thread, the key of its row and its run time; undefined off a roll or on a note. `zoom` is how big the score is drawn, and `timeline` how it is spaced. */
export function rollSpotAt(
  target: EventTarget,
  pointer: { clientX: number; clientY: number },
  { zoom, timeline }: { zoom: number; timeline: Timeline },
): RollSpot | undefined {
  if (!(target instanceof Element) || target.closest(NOTE) !== null) return undefined;
  const roll = target.closest('[data-roll-thread]');
  if (roll === null) return undefined;
  // The page measures in zoomed pixels; rows and run times are in the score's own.
  const box = roll.getBoundingClientRect();
  const row = Math.floor((pointer.clientY - box.top) / zoom / ROW_PIXELS);
  return {
    thread: Number(roll.getAttribute('data-roll-thread')),
    key: Number(roll.getAttribute('data-roll-top')) - row,
    time: timeAt(timeline, (pointer.clientX - box.left) / zoom),
  };
}
