// Each instrument's General MIDI programs, from 0 as a file writes them (the standard's list counts
// from 1). A file gets the first; a program reads back as the first instrument listing it.
const INSTRUMENT_PROGRAMS: [string, number[]][] = [
  ['sound.piano', [0, 1, 2, 3, 4, 5, 6, 7]],
  ['sound.celeste', [8, 9, 10, 112]],
  ['sound.vibraphone', [11, 14, 114]],
  ['sound.xylophone', [13, 12, 108, 113, 115, 116, 117, 118, 119]],
  ['sound.dulcimer', [15]],
  ['sound.harmonium', [20, 16, 17, 18, 19, 21, 22, 23]],
  ['sound.guitar', [24]],
  ['sound.acoustic-guitar', [25]],
  ['sound.electric-guitar', [27, 26, 28, 29, 30, 31]],
  ['sound.bass', [32, 33, 34, 35, 36, 37, 38, 39]],
  ['sound.violin', [40, 44, 45, 48, 49, 110]],
  ['sound.viola', [41]],
  ['sound.cello', [42]],
  ['sound.double-bass', [43, 47]],
  ['sound.koto', [107, 46]],
  ['sound.trumpet', [56, 59, 61]],
  ['sound.trombone', [57, 60]],
  ['sound.tuba', [58]],
  ['sound.saxophone', [65, 64, 66, 67]],
  ['sound.oboe', [68, 69, 109, 111]],
  ['sound.bassoon', [70]],
  ['sound.clarinet', [71]],
  ['sound.flute', [73, 72, 74, 75, 76, 77, 78, 79]],
  // The default sound, so it is first for 81, the sawtooth lead, which the sawtooth writes too.
  ['sound.electronic-synth', [81, 50, 51, 55, 88, 89, 90, 91, 92, 93, 94, 95]],
  ['sound.square', [80]],
  ['sound.sawtooth', [81, 62, 63, 84, 86, 87]],
  ['sound.triangle', [82, 83]],
  ['sound.sine', [85, 52, 53, 54]],
  ['sound.fm', [98, 96, 97, 99, 100, 101, 102, 103, 120, 121, 122, 123, 124, 125, 126, 127]],
  ['sound.sitar', [104]],
  ['sound.banjo', [105, 106]],
  // These have no program of their own, so each writes its nearest and reads back as that one.
  ['sound.mandolin', [25]],
  ['sound.am', [81]],
  ['sound.duo', [81]],
];

// Each drum's General MIDI drum keys, by the same rule: 55 reads back as the splash, not the clang.
const DRUM_KEYS: [string, number[]][] = [
  ['drums.bass-drum', [35, 86, 87]],
  ['drums.kick', [36]],
  ['drums.snare', [38, 37]],
  ['drums.hard-snare', [40]],
  ['drums.clap', [39, 27, 31, 32, 33, 85]],
  ['drums.floor-tom', [43, 41]],
  ['drums.low-tom', [45]],
  ['drums.mid-tom', [47, 48]],
  ['drums.high-tom', [50]],
  ['drums.tom', [41, 65, 66]],
  ['drums.hi-hat', [42, 70]],
  ['drums.pedal-hi-hat', [44]],
  ['drums.open-hi-hat', [46]],
  ['drums.crash', [49, 52, 57]],
  ['drums.ride-bell', [53, 34, 51, 59]],
  ['drums.finger-cymbals', [69, 54, 83]],
  ['drums.splash', [55]],
  ['drums.clang', [55]],
  ['drums.cow-bell', [56, 67, 68]],
  ['drums.slap', [28, 29, 30, 58, 73, 74, 75, 76, 77]],
  ['drums.cup-drum', [60, 61]],
  ['drums.darbuka-drum', [62, 63, 64, 78, 79]],
  ['drums.chime', [84, 71, 72, 82]],
  ['drums.triangle-bell', [81, 80]],
  ['drums.raindrop', [88]],
  // These have no key of their own, so each writes its nearest and reads back as that one.
  ['drums.heavy-kick', [35]],
  ['drums.soft-snare', [38]],
  ['drums.snare-roll', [38]],
  ['drums.closed-hi-hat', [42]],
  ['drums.high-cow-bell', [56]],
  ['drums.gong', [52]],
  ['drums.taiko', [41]],
];

// A program or key we have nothing for plays as the piano or the kick, General MIDI's first
// program and its bass drum; an instrument or drum with none writes them too.
const DEFAULT_INSTRUMENT = 'sound.piano';
const DEFAULT_PROGRAM = 0;
const DEFAULT_DRUM = 'drums.kick';
const DEFAULT_DRUM_KEY = 36;

/** The General MIDI program an instrument plays as, like 40 for `sound.violin`. */
export function programOf(instrument: string): number {
  const found = INSTRUMENT_PROGRAMS.find(([name]) => name === instrument);
  return found?.[1][0] ?? DEFAULT_PROGRAM;
}

/** The General MIDI drum key a drum plays as, like 38 for `drums.snare`. */
export function midiDrumKey(instrument: string): number {
  const found = DRUM_KEYS.find(([name]) => name === instrument);
  return found?.[1][0] ?? DEFAULT_DRUM_KEY;
}

/** Our instrument for a General MIDI program, like `sound.violin` for 40. */
export function instrumentOf(program: number): string {
  const found = INSTRUMENT_PROGRAMS.find(([, programs]) => programs.includes(program));
  return found?.[0] ?? DEFAULT_INSTRUMENT;
}

/** Our drum for a General MIDI drum key, like `drums.snare` for 38. */
export function drumOf(key: number): string {
  const found = DRUM_KEYS.find(([, keys]) => keys.includes(key));
  return found?.[0] ?? DEFAULT_DRUM;
}

/** Our drum for a key in a notation file: the drum placed at the note's line when the key is one of its keys, else `drumOf`. */
export function drumOfKeyAt(key: number, placed: string): string {
  const placedKeys = DRUM_KEYS.find(([name]) => name === placed)?.[1] ?? [];
  return placedKeys.includes(key) ? placed : drumOf(key);
}
