import type { BlockCtx, MayPause, Value } from '@rbs/plugin-api';
import { addPitch } from './add-pitch';
import {
  customOctaveOfNumber,
  customStepsPerOctave,
  edoPitchOfNumber,
  semitoneOfNumber,
} from './pitch-numbers';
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
import { stepPitch } from './pitch-moves';
import { playerForBlock, settingsOf } from './player';
import { placeOnScale } from './scale-places';
import { tuningOf } from './thread-state';

/** The tuning of one of music's own blocks: its thread's key and temperament, else the settings'. */
export function tuningForBlock(ctx: BlockCtx): Tuning {
  return tuningOf(settingsOf(ctx), ctx.memory(musicMemory));
}

/** Adds a pitch to the note the block's thread is building, or plays it as a 1/4 note on its own. */
export function* addPitchFromBlock(ctx: BlockCtx, pitch: PitchValue): MayPause<void> {
  const player = playerForBlock(ctx);
  yield* addToNote(player, (note) => {
    addPitch(player, note, pitch);
  });
}

// A key with no sharps or flats, and its scale, so a pitch number is spelled the same in every key.
const NATURAL_KEY = { tonic: 'C', mode: 'major' };
const NATURAL_SCALE = { tonic: 0, offsets: modeOffsets('major') };

/** The pitch a pitch number names: semitones from C4, or from the pitch `set-pitch-number-offset` chose. Spelled with flats in every key. */
export function pitchOfNumber(ctx: BlockCtx, pitchNumber: number): PitchValue {
  const thread = ctx.memory(musicMemory);
  const tuning = tuningForBlock(ctx);
  const stepsPerOctave = edoStepsPerOctave(tuning.temperament);
  if (stepsPerOctave !== undefined)
    return edoPitchOfNumber(pitchNumber, thread, tuning, stepsPerOctave);
  // Movable do needs the real key to name the pitch, so there the key still decides.
  const spelling = tuning.isMovableDo
    ? tuning
    : { ...tuning, key: NATURAL_KEY, scale: NATURAL_SCALE };
  return pitchFromSemitone(
    semitoneOfNumber(pitchNumber, thread, tuning),
    'solfege',
    spelling,
    'flat',
  );
}

/** The octave of the pitch a pitch number names; in a custom temperament of other than 12 steps, of the step it plays. */
export function octaveOfNumber(ctx: BlockCtx, pitchNumber: number): number {
  const tuning = tuningForBlock(ctx);
  if (customStepsPerOctave(tuning) === undefined) return pitchOfNumber(ctx, pitchNumber).octave;
  return customOctaveOfNumber(pitchNumber, ctx.memory(musicMemory), tuning);
}

/** A pitch slot's value in semitones from C0; hertz go to the nearest semitone. Stops the thread when it isn't a pitch. */
export function semitoneOfSlot(ctx: BlockCtx, value: Value, tuning: Tuning): number {
  const read = readPitch(value);
  if (read === undefined) return ctx.fail('notPitch', { value });
  if (typeof read === 'number') return semitoneFromHertz(read, tuning.a4);
  return semitoneOf(read, tuning) ?? ctx.fail('notPitch', { value });
}

/** A pitch slot's value as a named pitch; hertz go to the nearest semitone's pitch. Stops the thread when it isn't a pitch. */
export function pitchOfSlot(ctx: BlockCtx, value: Value, tuning: Tuning): PitchValue {
  const read = readPitch(value);
  if (read === undefined) return ctx.fail('notPitch', { value });
  if (typeof read === 'number') {
    return pitchFromSemitone(semitoneFromHertz(read, tuning.a4), 'letters', tuning);
  }
  if (semitoneOf(read, tuning) === undefined) return ctx.fail('notPitch', { value });
  return read;
}

/** A pitch slot's place for walking the key's scale, as `placeOnScale` counts it; hertz go to the nearest semitone's pitch. */
export function placeOfSlot(ctx: BlockCtx, value: Value, tuning: Tuning): number {
  return placeOnScale(pitchOfSlot(ctx, value, tuning), tuning) ?? ctx.fail('notPitch', { value });
}

/** The music memory whose notes this thread reads: an on-every-beat helper reads its owner's. */
export function playedNotesMemory(ctx: BlockCtx): MusicThreadMemory {
  const owner = ctx.sharedMemory(musicMemory).beatHelperOwners[String(ctx.thread.id)];
  const ownerMemory = owner === undefined ? undefined : ctx.memoryOf(owner.thread, musicMemory);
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

// The note is found by `stepPitch`, so a mode made in a temperament like `equal-19` is walked in its own steps.
/** Semitones from the last written pitch (sol 4 before any) to the note this many steps along the key's scale: 1 is the next note up. */
export function scaleStepSize(ctx: BlockCtx, steps: number): number {
  const tuning = tuningForBlock(ctx);
  const last = ctx.memory(musicMemory).lastWrittenPitch ?? FIRST_PITCH;
  const next = stepPitch(last, steps, tuning);
  return (semitoneOf(next, tuning) ?? 0) - (semitoneOf(last, tuning) ?? 0);
}
