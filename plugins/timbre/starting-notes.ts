import type { NewBlock } from '@rbs/plugin-api';

function noteOf(name: string, value: string): NewBlock {
  const pitch = { name: 'music.pitch', slots: { pitch: { name, octave: 4 } } };
  return { name: 'music.note', slots: { value }, inside: { do: [pitch] } };
}

/** The notes a new timbre block comes with, for its Play: sol, mi, then a longer sol. */
export const STARTING_NOTES: NewBlock[] = [
  noteOf('sol', '1/4'),
  noteOf('mi', '1/4'),
  noteOf('sol', '1/2'),
];
