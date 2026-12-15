// General MIDI drum keys for each sound of the drums plugin, keyed by our full names.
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
  'drums.crash': 49,
  'drums.clap': 39,
  'drums.slap': 40,
  'drums.raindrop': 88,
  'drums.splash': 55,
  // No exact match, so each takes the nearest General MIDI drum.
  'drums.bass-drum': 35,
  'drums.clang': 55,
};

// A drum with no key plays as the bass drum.
const DEFAULT_DRUM_KEY = 36;

/** The General MIDI drum key a sound plays as on the drum channel, like 38 for `drums.snare`. */
export function midiDrumKey(instrument: string): number {
  return DRUM_KEYS[instrument] ?? DEFAULT_DRUM_KEY;
}
