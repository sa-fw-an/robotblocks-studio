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

// General MIDI drum keys for each kit sound, keyed by our full names.
const DRUM_KEYS: Record<string, number> = {
  'drums.snare': 38,
  'drums.hard-snare': 40,
  'drums.soft-snare': 38,
  'drums.snare-roll': 38,
  'drums.kick': 36,
  'drums.heavy-kick': 35,
  'drums.tom': 41,
  'drums.high-tom': 50,
  'drums.mid-tom': 47,
  'drums.low-tom': 45,
  'drums.floor-tom': 43,
  'drums.cup-drum': 47,
  'drums.darbuka-drum': 50,
  'drums.taiko': 56,
  'drums.hi-hat': 42,
  'drums.closed-hi-hat': 42,
  'drums.open-hi-hat': 46,
  'drums.pedal-hi-hat': 44,
  'drums.ride-bell': 53,
  'drums.cow-bell': 56,
  'drums.high-cow-bell': 56,
  'drums.triangle-bell': 81,
  'drums.finger-cymbals': 69,
  'drums.chime': 82,
  'drums.gong': 52,
  'drums.clang': 55,
  'drums.crash': 49,
  'drums.clap': 39,
  'drums.slap': 40,
  'drums.raindrop': 88,
  // No exact match, so each takes the nearest General MIDI drum.
  'drums.bass-drum': 35,
  'drums.splash': 55,
};

// A drum with no key plays as the bass drum.
const DEFAULT_DRUM_KEY = 36;

/** The General MIDI program an instrument plays as, like 40 for `sound.violin`. */
export function programOf(instrument: string): number {
  return PROGRAMS[instrument] ?? DEFAULT_PROGRAM;
}

/** The General MIDI drum key a hit plays as on the drum channel, like 38 for `drums.snare`. */
export function drumKeyOf(instrument: string): number {
  return DRUM_KEYS[instrument] ?? DEFAULT_DRUM_KEY;
}
