// General MIDI program numbers (0 to 127) for each instrument, keyed by our full
// instrument names.
const PROGRAMS: Record<string, number> = {
  'sound.piano': 0,
  'sound.violin': 40,
  'sound.viola': 41,
  'sound.cello': 42,
  'sound.double-bass': 43,
  'sound.bass': 32,
  'sound.sitar': 104,
  'sound.guitar': 24,
  'sound.acoustic-guitar': 25,
  'sound.electric-guitar': 27,
  'sound.flute': 73,
  'sound.clarinet': 71,
  'sound.saxophone': 65,
  'sound.tuba': 58,
  'sound.trumpet': 56,
  'sound.oboe': 68,
  'sound.trombone': 57,
  'sound.banjo': 105,
  'sound.koto': 107,
  'sound.dulcimer': 15,
  'sound.bassoon': 70,
  'sound.celeste': 8,
  'sound.xylophone': 13,
  'sound.electronic-synth': 81,
  'sound.sine': 81,
  'sound.square': 80,
  'sound.sawtooth': 81,
  'sound.triangle': 81,
  'sound.vibraphone': 11,
  // No exact match, so each takes the nearest General MIDI sound.
  'sound.harmonium': 20,
  'sound.mandolin': 25,
  'sound.am': 81,
  'sound.fm': 81,
  'sound.duo': 81,
};

// An instrument with no number plays as Acoustic Grand Piano.
const DEFAULT_PROGRAM = 0;

/** The General MIDI program an instrument plays as, like 40 for `sound.violin`. */
export function programOf(instrument: string): number {
  return PROGRAMS[instrument] ?? DEFAULT_PROGRAM;
}
