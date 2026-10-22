import type { InstrumentSource, SynthName } from './services';

/** The groups the instrument picker shows on its inner ring. `more` holds other plugins' instruments. */
export type Family = 'keys' | 'bowed' | 'plucked' | 'wind' | 'percussion' | 'electronic' | 'more';

type BuiltInInstrument = { name: string; family: Family; source: InstrumentSource };

// A pitched instrument's hit, which has no pitch of its own, plays middle C.
export const MIDDLE_C_HZ = 261.63;

// What an instrument that is unknown, or fails to load, plays instead (07 §10.3).
export const FALLBACK_SYNTH: SynthName = 'triangle';

// The build copies each recording next to the app, with a hashed name (10 §3.3).
function sampleUrl(file: string): string {
  return new URL(`./samples/${file}.mp3`, import.meta.url).href;
}

// Each file in samples/ and the note it sounds at: v3's SAMPLECENTERNO and MULTIPITCH, except
// where measuring the recording found v3 wrong, so a block's note sounds at the pitch it names.
function recorded(notes: Record<string, string>, defaultVolume?: number): InstrumentSource {
  const recordings = Object.entries(notes).map(([file, note]) => ({ url: sampleUrl(file), note }));
  return { kind: 'sample', recordings, defaultVolume };
}

function synth(name: SynthName, defaultVolume?: number): InstrumentSource {
  return { kind: 'synth', synth: name, hz: MIDDLE_C_HZ, defaultVolume };
}

// v3's instruments (synthutils.js VOICENAMES), each with its recording and its default volume
// (DEFAULTSYNTHVOLUME). Families are the picker's, finer than v3's string, wind and percussion.
export const BUILT_IN_INSTRUMENTS: readonly BuiltInInstrument[] = [
  { name: 'electronic-synth', family: 'electronic', source: synth('electronic', 90) },
  { name: 'piano', family: 'keys', source: recorded({ piano: 'C4' }, 100) },
  // v3 says C4; the recording sounds C3.
  { name: 'harmonium', family: 'keys', source: recorded({ harmonium: 'C3' }, 100) },
  // v3 says C3, the written note; the recording sounds C4.
  { name: 'celeste', family: 'keys', source: recorded({ celeste: 'C4' }) },
  { name: 'violin', family: 'bowed', source: recorded({ violin: 'C5' }, 20) },
  { name: 'viola', family: 'bowed', source: recorded({ viola: 'D4' }, 20) },
  { name: 'cello', family: 'bowed', source: recorded({ cello: 'C3' }) },
  { name: 'double-bass', family: 'bowed', source: recorded({ 'double-bass': 'C4' }) },
  { name: 'guitar', family: 'plucked', source: recorded({ guitar: 'C4' }) },
  { name: 'acoustic-guitar', family: 'plucked', source: recorded({ 'acoustic-guitar': 'C4' }) },
  { name: 'electric-guitar', family: 'plucked', source: recorded({ 'electric-guitar': 'C3' }) },
  { name: 'bass', family: 'plucked', source: recorded({ bass: 'C3' }) },
  // v3 says C6; the recording sounds C5.
  { name: 'banjo', family: 'plucked', source: recorded({ banjo: 'C5' }, 90) },
  {
    name: 'mandolin',
    family: 'plucked',
    source: recorded({ 'mandolin-a4': 'A4', 'mandolin-a5': 'A5', 'mandolin-a6': 'A6' }, 100),
  },
  { name: 'sitar', family: 'plucked', source: recorded({ sitar: 'C4' }, 100) },
  { name: 'koto', family: 'plucked', source: recorded({ koto: 'C5' }, 70) },
  { name: 'dulcimer', family: 'plucked', source: recorded({ dulcimer: 'C4' }) },
  { name: 'flute', family: 'wind', source: recorded({ flute: 'F#5' }, 90) },
  // Improved over v3, which says C4: the recording sounds G4, so v3's clarinet plays a fifth too high.
  { name: 'clarinet', family: 'wind', source: recorded({ clarinet: 'G4' }) },
  { name: 'saxophone', family: 'wind', source: recorded({ saxophone: 'C5' }) },
  { name: 'oboe', family: 'wind', source: recorded({ oboe: 'C4' }) },
  { name: 'bassoon', family: 'wind', source: recorded({ bassoon: 'D4' }) },
  // v3 says C3; the recording sounds C4.
  { name: 'trumpet', family: 'wind', source: recorded({ trumpet: 'C4' }) },
  { name: 'trombone', family: 'wind', source: recorded({ trombone: 'C3' }) },
  // v3 says C4; the recording sounds C3.
  { name: 'tuba', family: 'wind', source: recorded({ tuba: 'C3' }) },
  // v3 says C4, the written note; the recording sounds C5.
  { name: 'xylophone', family: 'percussion', source: recorded({ xylophone: 'C5' }, 100) },
  { name: 'vibraphone', family: 'percussion', source: recorded({ vibraphone: 'C5' }, 100) },
  { name: 'sine', family: 'electronic', source: synth('sine') },
  { name: 'square', family: 'electronic', source: synth('square') },
  { name: 'triangle', family: 'electronic', source: synth('triangle') },
  { name: 'sawtooth', family: 'electronic', source: synth('sawtooth') },
  { name: 'am', family: 'electronic', source: synth('am') },
  { name: 'fm', family: 'electronic', source: synth('fm') },
  { name: 'duo', family: 'electronic', source: synth('duo') },
];

/** The family of an instrument, by full name. Other plugins' instruments are in `more`. */
export function familyOf(instrument: string): Family {
  const builtIn = BUILT_IN_INSTRUMENTS.find((entry) => `sound.${entry.name}` === instrument);
  return builtIn?.family ?? 'more';
}
