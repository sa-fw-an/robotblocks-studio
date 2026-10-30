import { isPlainObject } from '@rbs/plugin-api';
import type { ProjectSlotValue } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../music/services';

/** A temperament's base pitch, in the form music saves a pitch, like `{ name: 'C', octave: 4 }`. */
export type BasePitch = { name: string; octave: number };

/** The 12 base pitches the tool offers, as letters, in the form a project saves them. */
export const BASE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const DEFAULT_BASE: BasePitch = { name: 'C', octave: 4 };
const SEMITONES_PER_OCTAVE = 12;

/** The base pitch a `set-temperament` block names, as one of the 12 letters, else C4. */
export function readBasePitch(
  value: ProjectSlotValue | undefined,
  pitches: MusicPitchesService,
): BasePitch {
  const pitch: Record<string, unknown> = isPlainObject(value) ? value : {};
  if (typeof pitch.name !== 'string' || typeof pitch.octave !== 'number') return DEFAULT_BASE;
  const semitones = pitches.semitonesOf({ name: pitch.name, octave: 0 });
  if (semitones === undefined) return DEFAULT_BASE;
  return {
    name: BASE_NAMES[(semitones + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE] ?? 'C',
    octave: pitch.octave,
  };
}

/** The base pitch's hertz in equal temperament, which the steps are multiplied from. */
export function baseHertz(base: BasePitch, pitches: MusicPitchesService): number {
  return pitches.hertzOfSemitones(
    base.octave * SEMITONES_PER_OCTAVE + BASE_NAMES.indexOf(base.name),
  );
}
