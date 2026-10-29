import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findProjectText } from '../v3-examples/read-v3-file.ts';
import type { Plain } from '../v3-examples/read-v3-file.ts';
import { crescendo, drumGroove, melody } from './v3-programs.ts';
import type { V3Note } from './v3-programs.ts';

/** One program to play in both apps. `ourInstrument` replaces an instrument our converter can't name. */
export type CompareCase = {
  name: string;
  v3Blocks: Plain[][];
  // How many notes start, when the program is ours to know; a chord's notes start together.
  noteCount?: number;
  ourInstrument?: { from: string; to: string };
};

// v3's own starting program: sol, mi, sol on the guitar.
const SOL_MI_SOL: V3Note[] = [
  { lengthDivisor: 4, pitches: [['sol', 4]] },
  { lengthDivisor: 4, pitches: [['mi', 4]] },
  { lengthDivisor: 2, pitches: [['sol', 4]] },
];

const RISING: V3Note[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'].map((solfege) => ({
  lengthDivisor: 8,
  pitches: [[solfege, 4]],
}));

// Every v3 voice name the instrument block offers.
const V3_VOICES = [
  'piano',
  'violin',
  'viola',
  'cello',
  'bass',
  'double bass',
  'sitar',
  'harmonium',
  'mandolin',
  'guitar',
  'acoustic guitar',
  'flute',
  'clarinet',
  'saxophone',
  'tuba',
  'trumpet',
  'oboe',
  'trombone',
  'banjo',
  'koto',
  'dulcimer',
  'electric guitar',
  'bassoon',
  'celeste',
  'xylophone',
  'electronic synth',
  'sine',
  'square',
  'sawtooth',
  'triangle',
  'vibraphone',
];

// v3 plays these through its timbre block; our picker names them sound.am, sound.fm and sound.duo.
const V3_TIMBRE_SYNTHS = [
  ['amsynth', 'sound.am'],
  ['fmsynth', 'sound.fm'],
  ['duosynth', 'sound.duo'],
];

const GROOVE = [
  ['kick drum', 'hi hat'],
  ['hi hat'],
  ['snare drum', 'hi hat'],
  ['hi hat'],
  ['kick drum', 'hi hat'],
  ['kick drum'],
  ['snare drum', 'hi hat'],
  ['hi hat'],
];

function readV3Example(mbv3: string, file: string): Plain[][] {
  const text = findProjectText(file, readFileSync(join(mbv3, 'examples', file), 'utf8'));
  // A checked boundary: v3's own example, which our converter checks again block by block.
  return JSON.parse(text) as Plain[][];
}

const DO_MI_SOL: V3Note[] = [
  {
    lengthDivisor: 1,
    pitches: [
      ['do', 4],
      ['mi', 4],
      ['sol', 4],
    ],
  },
];

function instrumentCases(): CompareCase[] {
  return [
    ...V3_VOICES.map((voice) => ({
      name: `sol mi sol: ${voice}`,
      v3Blocks: melody(voice, SOL_MI_SOL),
      noteCount: SOL_MI_SOL.length,
    })),
    ...V3_TIMBRE_SYNTHS.map(([voice = '', ours = '']) => ({
      name: `sol mi sol: ${voice}`,
      v3Blocks: melody(voice, SOL_MI_SOL),
      noteCount: SOL_MI_SOL.length,
      ourInstrument: { from: `sound.${voice}`, to: ours },
    })),
  ];
}

/** Every program the comparison plays. */
export function compareCases(mbv3: string): CompareCase[] {
  return [
    ...instrumentCases(),
    { name: 'chord do mi sol: piano', v3Blocks: melody('piano', DO_MI_SOL), noteCount: 1 },
    {
      name: 'chord do mi sol: electronic synth',
      v3Blocks: melody('electronic synth', DO_MI_SOL),
      noteCount: 1,
    },
    ...[
      { name: 'crescendo: electronic synth', v3Blocks: crescendo('electronic synth', 5, RISING) },
      { name: 'crescendo: violin', v3Blocks: crescendo('violin', 5, RISING) },
      { name: 'scale: piano', v3Blocks: melody('piano', RISING) },
      { name: 'scale: violin', v3Blocks: melody('violin', RISING) },
    ].map((each) => ({ ...each, noteCount: RISING.length })),
    { name: 'drum groove', v3Blocks: drumGroove(8, GROOVE), noteCount: GROOVE.length },
    { name: 'example: Hot Cross Buns', v3Blocks: readV3Example(mbv3, 'Hot-Cross-Buns.html') },
  ];
}
