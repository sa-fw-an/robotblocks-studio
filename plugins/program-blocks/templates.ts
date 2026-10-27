import type { ProjectBlock, Value } from '@rbs/plugin-api';

/** What `make-block` makes: a top block, and maybe one block in its `do` mouth. */
export type MadeBlocks = { top: ProjectBlock; inside?: ProjectBlock };

// v3's defaults for an input left out: sol 4 as a 1/4 note, and 90 beats a minute in 1/4 notes.
const DEFAULT_PITCH = 'sol';
const DEFAULT_OCTAVE = 4;
const DEFAULT_BOTTOM = 4;
const DEFAULT_BPM = 90;

function numberOr(value: Value | undefined, fallback: number): number {
  return typeof value === 'number' ? value : fallback;
}

// A note value like 1/8 is written by its bottom number, 8, as v3's make block takes it.
function noteValue(bottom: number): string | number {
  return bottom === 1 ? 1 : `1/${String(bottom)}`;
}

function noteOf([pitch, octave, bottom]: Value[]): MadeBlocks {
  const name = typeof pitch === 'string' ? pitch : DEFAULT_PITCH;
  return {
    top: { name: 'music.note', slots: { value: noteValue(numberOr(bottom, DEFAULT_BOTTOM)) } },
    inside: {
      name: 'music.pitch',
      slots: { pitch: { name, octave: numberOr(octave, DEFAULT_OCTAVE) } },
    },
  };
}

function tempoOf([bpm, beat]: Value[]): MadeBlocks {
  const slots = {
    bpm: numberOr(bpm, DEFAULT_BPM),
    'beat-value': noteValue(numberOr(beat, DEFAULT_BOTTOM)),
  };
  return { top: { name: 'music.set-tempo', slots } };
}

/** The blocks this name makes: one of v3's names, or any block by its full name, like `turtle.forward`. */
export function blocksFor(name: string, inputs: Value[]): MadeBlocks | undefined {
  if (name === 'note') return noteOf(inputs);
  if (name === 'tempo') return tempoOf(inputs);
  if (name === 'silence') return { top: { name: 'music.rest' } };
  if (name === 'start') return { top: { name: 'logic.start' } };
  if (name.includes('.')) return { top: { name } };
  return undefined;
}
