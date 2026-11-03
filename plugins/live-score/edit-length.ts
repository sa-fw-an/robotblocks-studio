import {
  divideFractions,
  fractionFromNumber,
  fractionToNumber,
  fractionToText,
  multiplyFractions,
  readFraction,
} from '@rbs/plugin-api';
import type { BlockId, Fraction, PlainValue, PluginApi } from '@rbs/plugin-api';
import type { LiveNote } from './live-score';
import { valueWords } from './note-labels';
import { nextNoteValue, snapNoteValue } from './note-value-snap';
import { markChanged } from './score-keeper';
import type { ScoreKeeper } from './score-keeper';
import { cantEditWords, changedWords, readSlot, slotsStep } from './slot-edits';

/** Picks a note block's new value from the one it has now; undefined to keep it. */
type ChooseValue = (current: Fraction) => Fraction | undefined;

// A note value slot is a fraction slot: a whole value is saved as a number, any other as text like `1/4` (05 §3.1).
export function readSavedValue(value: PlainValue): Fraction | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return fractionFromNumber(value);
  return typeof value === 'string' ? readFraction(value) : undefined;
}

export function savedValue(value: Fraction): PlainValue {
  return value.bottom === 1 ? value.top : fractionToText(value);
}

function notesOf(keeper: ScoreKeeper, noteBlock: BlockId): LiveNote[] {
  return keeper.score.threads
    .flatMap((thread) => thread.notes)
    .filter((note) => note.block === noteBlock);
}

// Every note this block played grows or shrinks at once, by the same amount as its value.
function stretchNotes(notes: readonly LiveNote[], change: Fraction): void {
  for (const note of notes) {
    note.noteValue = multiplyFractions(note.noteValue, change);
    note.length *= fractionToNumber(change);
  }
}

function editNoteValue(
  api: PluginApi,
  keeper: ScoreKeeper,
  noteBlock: BlockId,
  choose: ChooseValue,
): string | undefined {
  const reading = readSlot(api.program.read(), noteBlock, 'music.note', 'value');
  if (reading.kind !== 'plain') return cantEditWords(api, reading);
  const current = readSavedValue(reading.value);
  if (current === undefined || current.top <= 0) return cantEditWords(api, { kind: 'other' });
  const next = choose(current);
  if (next === undefined || fractionToNumber(next) === fractionToNumber(current)) return undefined;
  const label = 'live-score.steps.length';
  api.program.apply(
    slotsStep(noteBlock, { value: reading.value }, { value: savedValue(next) }, label),
  );
  const notes = notesOf(keeper, noteBlock);
  stretchNotes(notes, divideFractions(next, current));
  markChanged(keeper, noteBlock);
  const shown = notes[0];
  return changedWords(
    api,
    shown === undefined ? fractionToText(next) : valueWords(shown, (key) => api.text.find(key)),
  );
}

/** Makes a note block's value longer (1) or shorter (-1) by one snap value, in one edit step. Gives the words to show. */
export function stepNoteLength(
  api: PluginApi,
  keeper: ScoreKeeper,
  noteBlock: BlockId,
  direction: 1 | -1,
): string | undefined {
  return editNoteValue(api, keeper, noteBlock, (current) =>
    nextNoteValue(fractionToNumber(current), direction),
  );
}

/** Sets a note block's value to the snap value nearest to its sound made this many seconds longer, in one edit step. */
export function stretchNoteLength(
  api: PluginApi,
  keeper: ScoreKeeper,
  noteBlock: BlockId,
  extraSeconds: number,
): string | undefined {
  const length = notesOf(keeper, noteBlock)[0]?.length ?? 0;
  if (length <= 0) return undefined;
  const ratio = (length + extraSeconds) / length;
  return editNoteValue(api, keeper, noteBlock, (current) =>
    snapNoteValue(fractionToNumber(current) * ratio),
  );
}
