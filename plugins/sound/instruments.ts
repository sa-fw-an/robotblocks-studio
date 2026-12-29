import type { InstrumentPrograms, InstrumentSource, SynthName } from './services';

/** The groups the instrument picker shows on its inner ring. `more` holds other plugins' instruments. */
export type Family = 'keys' | 'bowed' | 'plucked' | 'wind' | 'percussion' | 'electronic' | 'more';

type BuiltInInstrument = {
  name: string;
  family: Family;
  midi: InstrumentPrograms;
  source: InstrumentSource;
};

// A pitched instrument's hit, which has no pitch of its own, plays middle C.
export const MIDDLE_C_HZ = 261.63;

// What an instrument that is unknown, or fails to load, plays instead.
export const FALLBACK_SYNTH: SynthName = 'triangle';

// The build copies each recording next to the app, with a hashed name.
function sampleUrl(file: string): string {
  return new URL(`./samples/${file}.mp3`, import.meta.url).href;
}

// Each file in samples/ and the note it sounds at, so a block's note sounds at the pitch it names.
function recorded(notes: Record<string, string>, defaultVolume?: number): InstrumentSource {
  const recordings = Object.entries(notes).map(([file, note]) => ({ url: sampleUrl(file), note }));
  return { kind: 'sample', recordings, defaultVolume };
}

function synth(name: SynthName, defaultVolume?: number): InstrumentSource {
  return { kind: 'synth', synth: name, hz: MIDDLE_C_HZ, defaultVolume };
}

// The built-in instruments, each with its MIDI programs, its recording and its default volume.
export const BUILT_IN_INSTRUMENTS: readonly BuiltInInstrument[] = [
  // The default sound, so it reads 81, the sawtooth lead, which the sawtooth writes too.
  {
    name: 'electronic-synth',
    family: 'electronic',
    midi: { writes: 81, reads: [81, 50, 51, 55, 88, 89, 90, 91, 92, 93, 94, 95] },
    source: synth('electronic', 90),
  },
  {
    name: 'piano',
    family: 'keys',
    midi: { writes: 0, reads: [0, 1, 2, 3, 4, 5, 6, 7] },
    source: recorded({ piano: 'C4' }, 100),
  },
  {
    name: 'harmonium',
    family: 'keys',
    midi: { writes: 20, reads: [20, 16, 17, 18, 19, 21, 22, 23] },
    source: recorded({ harmonium: 'C3' }, 100),
  },
  {
    name: 'celeste',
    family: 'keys',
    midi: { writes: 8, reads: [8, 9, 10, 112] },
    source: recorded({ celeste: 'C4' }),
  },
  {
    name: 'violin',
    family: 'bowed',
    midi: { writes: 40, reads: [40, 44, 45, 48, 49, 110] },
    source: recorded({ violin: 'C5' }, 20),
  },
  {
    name: 'viola',
    family: 'bowed',
    midi: { writes: 41, reads: [41] },
    source: recorded({ viola: 'D4' }, 20),
  },
  {
    name: 'cello',
    family: 'bowed',
    midi: { writes: 42, reads: [42] },
    source: recorded({ cello: 'C3' }),
  },
  {
    name: 'double-bass',
    family: 'bowed',
    midi: { writes: 43, reads: [43, 47] },
    source: recorded({ 'double-bass': 'C4' }),
  },
  {
    name: 'guitar',
    family: 'plucked',
    midi: { writes: 24, reads: [24] },
    source: recorded({ guitar: 'C4' }),
  },
  {
    name: 'acoustic-guitar',
    family: 'plucked',
    midi: { writes: 25, reads: [25] },
    source: recorded({ 'acoustic-guitar': 'C4' }),
  },
  {
    name: 'electric-guitar',
    family: 'plucked',
    midi: { writes: 27, reads: [27, 26, 28, 29, 30, 31] },
    source: recorded({ 'electric-guitar': 'C3' }),
  },
  {
    name: 'bass',
    family: 'plucked',
    midi: { writes: 32, reads: [32, 33, 34, 35, 36, 37, 38, 39] },
    source: recorded({ bass: 'C3' }),
  },
  {
    name: 'banjo',
    family: 'plucked',
    midi: { writes: 105, reads: [105, 106] },
    source: recorded({ banjo: 'C5' }, 90),
  },
  {
    name: 'mandolin',
    family: 'plucked',
    midi: { writes: 25, reads: [] },
    source: recorded({ 'mandolin-a4': 'A4', 'mandolin-a5': 'A5', 'mandolin-a6': 'A6' }, 100),
  },
  {
    name: 'sitar',
    family: 'plucked',
    midi: { writes: 104, reads: [104] },
    source: recorded({ sitar: 'C4' }, 100),
  },
  {
    name: 'koto',
    family: 'plucked',
    midi: { writes: 107, reads: [107, 46] },
    source: recorded({ koto: 'C5' }, 70),
  },
  {
    name: 'dulcimer',
    family: 'plucked',
    midi: { writes: 15, reads: [15] },
    source: recorded({ dulcimer: 'C4' }),
  },
  {
    name: 'flute',
    family: 'wind',
    midi: { writes: 73, reads: [73, 72, 74, 75, 76, 77, 78, 79] },
    source: recorded({ flute: 'F#5' }, 90),
  },
  {
    name: 'clarinet',
    family: 'wind',
    midi: { writes: 71, reads: [71] },
    source: recorded({ clarinet: 'G4' }),
  },
  {
    name: 'saxophone',
    family: 'wind',
    midi: { writes: 65, reads: [65, 64, 66, 67] },
    source: recorded({ saxophone: 'C5' }),
  },
  {
    name: 'oboe',
    family: 'wind',
    midi: { writes: 68, reads: [68, 69, 109, 111] },
    source: recorded({ oboe: 'C4' }),
  },
  {
    name: 'bassoon',
    family: 'wind',
    midi: { writes: 70, reads: [70] },
    source: recorded({ bassoon: 'D4' }),
  },
  {
    name: 'trumpet',
    family: 'wind',
    midi: { writes: 56, reads: [56, 59, 61] },
    source: recorded({ trumpet: 'C4' }),
  },
  {
    name: 'trombone',
    family: 'wind',
    midi: { writes: 57, reads: [57, 60] },
    source: recorded({ trombone: 'C3' }),
  },
  {
    name: 'tuba',
    family: 'wind',
    midi: { writes: 58, reads: [58] },
    source: recorded({ tuba: 'C3' }),
  },
  {
    name: 'xylophone',
    family: 'percussion',
    midi: { writes: 13, reads: [13, 12, 108, 113, 115, 116, 117, 118, 119] },
    source: recorded({ xylophone: 'C5' }, 100),
  },
  {
    name: 'vibraphone',
    family: 'percussion',
    midi: { writes: 11, reads: [11, 14, 114] },
    source: recorded({ vibraphone: 'C5' }, 100),
  },
  {
    name: 'sine',
    family: 'electronic',
    midi: { writes: 85, reads: [85, 52, 53, 54] },
    source: synth('sine'),
  },
  {
    name: 'square',
    family: 'electronic',
    midi: { writes: 80, reads: [80] },
    source: synth('square'),
  },
  {
    name: 'triangle',
    family: 'electronic',
    midi: { writes: 82, reads: [82, 83] },
    source: synth('triangle'),
  },
  {
    name: 'sawtooth',
    family: 'electronic',
    midi: { writes: 81, reads: [62, 63, 84, 86, 87] },
    source: synth('sawtooth'),
  },
  { name: 'am', family: 'electronic', midi: { writes: 81, reads: [] }, source: synth('am') },
  {
    name: 'fm',
    family: 'electronic',
    midi: {
      writes: 98,
      reads: [98, 96, 97, 99, 100, 101, 102, 103, 120, 121, 122, 123, 124, 125, 126, 127],
    },
    source: synth('fm'),
  },
  { name: 'duo', family: 'electronic', midi: { writes: 81, reads: [] }, source: synth('duo') },
];

/** The family of an instrument, by full name. Other plugins' instruments are in `more`. */
export function familyOf(instrument: string): Family {
  const builtIn = BUILT_IN_INSTRUMENTS.find((entry) => `sound.${entry.name}` === instrument);
  return builtIn?.family ?? 'more';
}
