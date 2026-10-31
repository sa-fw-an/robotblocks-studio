import type { PluginApi } from '@rbs/plugin-api';
import { editDrum } from '../edit-drum';
import { stepNoteLength, stretchNoteLength } from '../edit-length';
import { editPitch } from '../edit-pitch';
import { countPlays } from '../live-score';
import { ROW_PIXELS } from '../piano-roll-plan';
import type { ScoreKeeper } from '../score-keeper';
import { STEP_PIXELS } from '../staff-layout';
import { PIXELS_PER_SECOND } from '../timeline';
import type { NoteDrop } from './use-note-drag';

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
export function dropEdit(api: PluginApi, keeper: ScoreKeeper, drop: NoteDrop): string | undefined {
  if (drop.edit === 'length') {
    const noteBlock = drop.note.getAttribute('data-note') ?? '';
    return stretchNoteLength(api, keeper, noteBlock, drop.dx / PIXELS_PER_SECOND);
  }
  const pixels = PIXELS_PER_STEP[drop.edit];
  if (pixels === undefined) return undefined;
  // Up the screen is up.
  const steps = Math.round(-drop.dy / pixels);
  return steps === 0 ? undefined : moveUpOrDown(api, keeper, drop.note, steps);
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
