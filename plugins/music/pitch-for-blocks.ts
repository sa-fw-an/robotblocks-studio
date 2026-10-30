import type { BlockCtx, MayPause, Value } from '@rbs/plugin-api';
import { addPitch } from './add-pitch';
import { edoPitchOfNumber } from './pitch-numbers';
import { edoStepsPerOctave } from './edo-steps';
import musicMemory from './memory';
import { modeOffsets } from './modes';
import type { MusicThreadMemory } from './memory';
import { pitchFromSemitone, semitoneFromHertz, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { FIRST_PITCH } from './pitch-names';
import type { PitchValue } from './pitch-names';
import { readPitch } from './pitch-value';
import { addToNote } from './play-note';
import { playerForBlock, settingsOf } from './player';
import { placeOnScale } from './scale-places';
import { stepAlongScale } from './scales';
import { tuningOf } from './thread-state';

/** The tuning of one of music's own blocks: its thread's key and temperament, else the settings'. */
export function tuningForBlock(ctx: BlockCtx): Tuning {
  return tuningOf(settingsOf(ctx), ctx.memory(musicMemory));
}

/** Adds a pitch to the note the block's thread is building, or plays it as a 1/4 note on its own. */
export function* addPitchFromBlock(ctx: BlockCtx, pitch: PitchValue): MayPause<void> {
  const player = playerForBlock(ctx);
  const thread = ctx.memory(musicMemory);
  yield* addToNote(player, (note) => {
    addPitch(player.settings, thread, note, pitch);
  });
}

// A key with no sharps or flats, and its scale, so a pitch number is spelled the same in every key.
const NATURAL_KEY = { tonic: 'C', mode: 'major' };
const NATURAL_SCALE = { tonic: 0, offsets: modeOffsets('major') };

/** The pitch a pitch number names: semitones from C4, or from the pitch `set-pitch-number-offset` chose. Spelled with flats in every key. */
export function pitchOfNumber(ctx: BlockCtx, pitchNumber: number): PitchValue {
  const thread = ctx.memory(musicMemory);
  const semitone = thread.pitchNumberZero + pitchNumber;
  const tuning = tuningForBlock(ctx);
  const stepsPerOctave = edoStepsPerOctave(tuning.temperament);
  if (stepsPerOctave !== undefined)
    return edoPitchOfNumber(pitchNumber, thread, tuning, stepsPerOctave);
  // Movable do needs the real key to name the pitch, so there the key still decides.
  const spelling = tuning.isMovableDo
    ? tuning
    : { ...tuning, key: NATURAL_KEY, scale: NATURAL_SCALE };
  return pitchFromSemitone(semitone, 'solfege', spelling, 'flat');
}

/** A pitch slot's value in semitones from C0; hertz go to the nearest semitone. Stops the thread when it isn't a pitch. */
export function semitoneOfSlot(ctx: BlockCtx, value: Value, tuning: Tuning): number {
  const read = readPitch(value);
  if (read === undefined) return ctx.fail('notPitch', { value });
  if (typeof read === 'number') return semitoneFromHertz(read, tuning.a4);
  return semitoneOf(read, tuning) ?? ctx.fail('notPitch', { value });
}

/** A pitch slot's place for walking the key's scale, as `placeOnScale` counts it; hertz go to the nearest semitone's pitch. */
export function placeOfSlot(ctx: BlockCtx, value: Value, tuning: Tuning): number {
  const read = readPitch(value);
  if (read === undefined) return ctx.fail('notPitch', { value });
  const pitch =
    typeof read === 'number'
      ? pitchFromSemitone(semitoneFromHertz(read, tuning.a4), 'letters', tuning)
      : read;
  return placeOnScale(pitch, tuning) ?? ctx.fail('notPitch', { value });
}

// The semitone (from C0) of the last pitch this thread played, or of sol 4 before any.
function lastSemitone(ctx: BlockCtx, tuning: Tuning): number {
  const last = ctx.memory(musicMemory).lastPitch ?? FIRST_PITCH;
  return semitoneOf(last, tuning) ?? 0;
}

/** The music memory whose notes this thread reads: an on-every-beat helper reads its owner's. */
export function playedNotesMemory(ctx: BlockCtx): MusicThreadMemory {
  const owner = ctx.sharedMemory(musicMemory).beatHelperOwners[String(ctx.thread.id)];
  const ownerMemory = owner === undefined ? undefined : ctx.memoryOf(owner, musicMemory);
  return ownerMemory ?? ctx.memory(musicMemory);
}

/** The semitones (from C0) of the last two notes' pitches, earlier one first, or null until two notes have played. */
export function lastTwoSemitones(ctx: BlockCtx): { before: number; last: number } | null {
  const { lastPitch, pitchBeforeLast } = playedNotesMemory(ctx);
  if (lastPitch === null || pitchBeforeLast === null) return null;
  const tuning = tuningForBlock(ctx);
  return {
    before: semitoneOf(pitchBeforeLast, tuning) ?? 0,
    last: semitoneOf(lastPitch, tuning) ?? 0,
  };
}

/** Semitones from the last pitch to the note this many steps along the key's scale: 1 is the next note up. */
export function scaleStepSize(ctx: BlockCtx, steps: number): number {
  const tuning = tuningForBlock(ctx);
  const last = lastSemitone(ctx, tuning);
  return stepAlongScale(last, tuning.scale, steps) - last;
}
