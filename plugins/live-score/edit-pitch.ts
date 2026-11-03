import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, PluginApi, PlainValue } from '@rbs/plugin-api';
import { stepPitchName, stepPitchText } from './pitch-step';
import { readPitch, trueSemitones } from './read-pitch';
import { markChanged } from './score-keeper';
import type { ScoreKeeper } from './score-keeper';
import { cantEditWords, changedWords, readSlot, slotsStep } from './slot-edits';

/** A pitch as music's `music.pitch` slot saves it, like `{ name: 'sol', octave: 4 }`. */
type SavedPitch = { name: string; octave: number };

// A pitch typed in hertz or as a scale degree is a number: it has no name to step.
function readSavedPitch(value: PlainValue): SavedPitch | undefined {
  if (!isPlainObject(value)) return undefined;
  const { name, octave } = value;
  if (typeof name !== 'string' || typeof octave !== 'number') return undefined;
  return { name, octave };
}

// How many semitones a saved pitch rises when it changes, so its heads rise as many, whatever shift a transpose adds.
function semitonesBetween(before: SavedPitch, after: SavedPitch): number | undefined {
  const from = readPitch(`${before.name} ${String(before.octave)}`);
  const to = readPitch(`${after.name} ${String(after.octave)}`);
  return from === undefined || to === undefined
    ? undefined
    : trueSemitones(to) - trueSemitones(from);
}

function headsOf(keeper: ScoreKeeper, pitchBlock: BlockId) {
  const notes = keeper.score.threads.flatMap((thread) => thread.notes);
  return notes.flatMap((note) => note.pitches).filter((pitch) => pitch.block === pitchBlock);
}

// Every head this block gave moves at once; the score draws what played, so it steps what played (11 §6.4).
function moveHeads(keeper: ScoreKeeper, pitchBlock: BlockId, steps: number, semitones: number) {
  let movedText = '';
  for (const pitch of headsOf(keeper, pitchBlock)) {
    pitch.text = stepPitchText(pitch.text, steps, semitones);
    // Its old hertz no longer holds, so the piano roll places it by its new name.
    pitch.hz = undefined;
    movedText = pitch.text;
  }
  markChanged(keeper, pitchBlock);
  return movedText;
}

/** Moves a pitch block's pitch up (more than 0) or down by written steps in one edit step, and its heads on the score. Gives the words to show. */
export function editPitch(
  api: PluginApi,
  keeper: ScoreKeeper,
  pitchBlock: BlockId,
  steps: number,
): string {
  const reading = readSlot(api.program.read(), pitchBlock, 'music.pitch', 'pitch');
  if (reading.kind !== 'plain') return cantEditWords(api, reading);
  // Inside an invert a written step up sounds down, so the score can't move what played the way it was asked.
  if (headsOf(keeper, pitchBlock).some((pitch) => pitch.shift === null)) {
    return api.text.find('edit.unevenShift');
  }
  const pitch = readSavedPitch(reading.value);
  const stepped = pitch === undefined ? undefined : stepPitchName(pitch.name, steps);
  if (pitch === undefined || stepped === undefined) return cantEditWords(api, { kind: 'other' });
  const after = { name: stepped.name, octave: pitch.octave + stepped.octaves };
  const semitones = semitonesBetween(pitch, after);
  if (semitones === undefined) return cantEditWords(api, { kind: 'other' });
  const label = 'live-score.steps.pitch';
  api.program.apply(slotsStep(pitchBlock, { pitch: reading.value }, { pitch: after }, label));
  return changedWords(api, moveHeads(keeper, pitchBlock, steps, semitones));
}
