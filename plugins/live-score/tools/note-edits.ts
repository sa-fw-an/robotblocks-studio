import type { PluginApi } from '@rbs/plugin-api';
import { stepNoteLength, stretchNoteLength } from '../edit-length';
import { editPitch } from '../edit-pitch';
import { ROW_PIXELS } from '../piano-roll-plan';
import type { ScoreKeeper } from '../score-keeper';
import { STEP_PIXELS } from '../staff-layout';
import { PIXELS_PER_SECOND } from '../timeline';
import type { NoteDrop } from './use-note-drag';

// How far a pitch moves for one written step: a step of the staff, or a row of the piano roll.
const PIXELS_PER_STEP: Record<string, number> = { pitch: STEP_PIXELS, 'roll-pitch': ROW_PIXELS };
const PITCH_KEYS: Record<string, number> = { ArrowUp: 1, ArrowDown: -1 };
const LENGTH_KEYS: Record<string, 1 | -1> = { 'Shift+ArrowRight': 1, 'Shift+ArrowLeft': -1 };

function blockOf(note: Element): string {
  return note.getAttribute('data-block') ?? '';
}

/** What letting go of a dragged note changes, as the words to show; undefined when it changes nothing. */
export function dropEdit(api: PluginApi, keeper: ScoreKeeper, drop: NoteDrop): string | undefined {
  if (drop.edit === 'length') {
    const noteBlock = drop.note.getAttribute('data-note') ?? '';
    return stretchNoteLength(api, keeper, noteBlock, drop.dx / PIXELS_PER_SECOND);
  }
  const pixels = PIXELS_PER_STEP[drop.edit];
  if (pixels === undefined) return undefined;
  // Up the screen is up in pitch.
  const steps = Math.round(-drop.dy / pixels);
  return steps === 0 ? undefined : editPitch(api, keeper, blockOf(drop.note), steps);
}

/** What a key, like `ArrowUp` or `Shift+ArrowLeft`, changes on a picked note, as the words to show; undefined when it changes nothing there. */
export function keyEdit(
  api: PluginApi,
  keeper: ScoreKeeper,
  note: Element,
  key: string,
): string | undefined {
  const noteBlock = note.getAttribute('data-note');
  const direction = LENGTH_KEYS[key];
  if (direction !== undefined && noteBlock !== null) {
    return stepNoteLength(api, keeper, noteBlock, direction);
  }
  const edit = note.getAttribute('data-edit');
  const steps = PITCH_KEYS[key];
  if (steps === undefined || edit === null || PIXELS_PER_STEP[edit] === undefined) return undefined;
  return editPitch(api, keeper, blockOf(note), steps);
}
