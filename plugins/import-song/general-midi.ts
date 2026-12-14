// Each of our instruments and the General MIDI programs (0 to 127) it plays. Where we have no
// exact match, a program takes the nearest instrument: an organ plays as the harmonium.
const INSTRUMENT_PROGRAMS: [string, number[]][] = [
  ['sound.piano', [0, 1, 2, 3, 4, 5, 6, 7]],
  ['sound.celeste', [8, 9, 10, 112]],
  ['sound.vibraphone', [11, 14, 114]],
  ['sound.xylophone', [12, 13, 108, 113, 115, 116, 117, 118, 119]],
  ['sound.dulcimer', [15]],
  ['sound.harmonium', [16, 17, 18, 19, 20, 21, 22, 23]],
  ['sound.guitar', [24]],
  ['sound.acoustic-guitar', [25]],
  ['sound.electric-guitar', [26, 27, 28, 29, 30, 31]],
  ['sound.bass', [32, 33, 34, 35, 36, 37, 38, 39]],
  ['sound.violin', [40, 44, 45, 48, 49, 110]],
  ['sound.viola', [41]],
  ['sound.cello', [42]],
  ['sound.double-bass', [43, 47]],
  ['sound.koto', [46, 107]],
  ['sound.trumpet', [56, 59, 61]],
  ['sound.trombone', [57, 60]],
  ['sound.tuba', [58]],
  ['sound.saxophone', [64, 65, 66, 67]],
  ['sound.oboe', [68, 69, 109, 111]],
  ['sound.bassoon', [70]],
  ['sound.clarinet', [71]],
  ['sound.flute', [72, 73, 74, 75, 76, 77, 78, 79]],
  ['sound.square', [80]],
  ['sound.sawtooth', [62, 63, 81, 84, 86, 87]],
  ['sound.triangle', [82, 83]],
  ['sound.sine', [52, 53, 54, 85]],
  ['sound.electronic-synth', [50, 51, 55, 88, 89, 90, 91, 92, 93, 94, 95]],
  ['sound.fm', [96, 97, 98, 99, 100, 101, 102, 103, 120, 121, 122, 123, 124, 125, 126, 127]],
  ['sound.sitar', [104]],
  ['sound.banjo', [105, 106]],
];

// Each kit sound and its General MIDI drum keys. A key reads as the first drum listed for it, so the
// darbuka (exported as 50) is the high tom; a later one only where a notation file places that drum.
const DRUM_KEYS: [string, number[]][] = [
  ['bass-drum', [35, 86, 87]],
  ['kick', [36]],
  ['snare', [37, 38]],
  ['hard-snare', [40]],
  ['clap', [27, 31, 32, 33, 39, 85]],
  ['floor-tom', [41, 43]],
  ['low-tom', [45]],
  ['mid-tom', [47, 48]],
  ['high-tom', [50]],
  ['tom', [65, 66, 41]],
  ['hi-hat', [42, 70]],
  ['pedal-hi-hat', [44]],
  ['open-hi-hat', [46]],
  ['crash', [49, 52, 57]],
  ['ride-bell', [34, 51, 53, 59]],
  ['finger-cymbals', [54, 69, 83]],
  ['clang', [55]],
  ['splash', [55]],
  ['cow-bell', [56, 67, 68]],
  ['slap', [28, 29, 30, 58, 73, 74, 75, 76, 77]],
  ['cup-drum', [60, 61]],
  ['darbuka-drum', [62, 63, 64, 78, 79]],
  ['chime', [71, 72, 82, 84]],
  ['triangle-bell', [80, 81]],
  ['raindrop', [88]],
];

// A key no kit sound has plays as the kick, as General MIDI's bass drum.
const DEFAULT_DRUM = 'kick';
const DEFAULT_INSTRUMENT = 'sound.piano';

/** Our instrument for a General MIDI program, like `sound.violin` for 40. */
export function instrumentOf(program: number): string {
  const found = INSTRUMENT_PROGRAMS.find(([, programs]) => programs.includes(program));
  return found?.[0] ?? DEFAULT_INSTRUMENT;
}

/** The kit sound, as a drum slot saves it, for a General MIDI drum key, like `snare` for 38. */
export function drumOf(key: number): string {
  const found = DRUM_KEYS.find(([, keys]) => keys.includes(key));
  return found?.[0] ?? DEFAULT_DRUM;
}

/** The kit sound for a General MIDI drum key in a notation file: the drum written at the note's place when the key is one of its keys, else `drumOf`. */
export function drumOfKeyAt(key: number, placed: string): string {
  const placedKeys = DRUM_KEYS.find(([drum]) => drum === placed)?.[1] ?? [];
  return placedKeys.includes(key) ? placed : drumOf(key);
}
