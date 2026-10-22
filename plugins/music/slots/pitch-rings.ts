import type { WheelRing } from '@rbs/plugin-api';
import { EAST_INDIAN, LETTERS, readPitchName, SOLFEGE, writePitchName } from '../pitch-names';
import type { PitchValue } from '../pitch-names';

// Inside out, like v3's pitch wheel: name, then sharps and flats, then octave (08 §11.2).
const NAME_RING = 0;
const ACCIDENTAL_RING = 1;
const ACCIDENTAL_SIGNS = ['♭♭', '♭', '♮', '♯', '♯♯'];
const LOWEST_ACCIDENTAL = -2;
const OCTAVES = [1, 2, 3, 4, 5, 6, 7, 8];

/** What the wheel reads out for each ring as a whole. */
export type PitchRingLabels = { name: string; accidental: string; octave: string };

/** The wheel's rings for a pitch: names in the chosen style (solfège, letters or East Indian), sharps and flats, and octave. */
export function pitchRings(pitch: PitchValue, style: string, labels: PitchRingLabels): WheelRing[] {
  // East Indian names show do to ti as sa to ni, and the pitch keeps its solfège name, as in v3.
  const names = style === 'letters' ? LETTERS : SOLFEGE;
  const words = style === 'east-indian' ? EAST_INDIAN : names;
  const name = readPitchName(pitch.name);
  const accidentals = ACCIDENTAL_SIGNS.map((sign, index) => ({
    key: String(index + LOWEST_ACCIDENTAL),
    word: sign,
  }));
  return [
    {
      label: labels.name,
      wedges: names.map((base, index) => ({ key: base, word: words[index] ?? base })),
      picked: name?.base,
    },
    { label: labels.accidental, wedges: accidentals, picked: String(name?.accidental ?? 0) },
    {
      label: labels.octave,
      wedges: OCTAVES.map((octave) => ({ key: String(octave), word: String(octave) })),
      picked: String(pitch.octave),
    },
  ];
}

/** The pitch after picking a wedge: one ring changes one part, and the other parts stay. */
export function pickPitchPart(pitch: PitchValue, ring: number, key: string): PitchValue {
  const name = readPitchName(pitch.name) ?? { base: key, accidental: 0 };
  if (ring === NAME_RING) {
    return {
      name: writePitchName({ base: key, accidental: name.accidental }),
      octave: pitch.octave,
    };
  }
  if (ring === ACCIDENTAL_RING) {
    return {
      name: writePitchName({ base: name.base, accidental: Number(key) }),
      octave: pitch.octave,
    };
  }
  return { name: pitch.name, octave: Number(key) };
}
