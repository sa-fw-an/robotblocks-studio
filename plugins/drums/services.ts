/** The kinds of drum a person tells apart by ear. A cymbal is a `bell`. */
export type DrumKind = 'kick' | 'snare' | 'clap' | 'hi-hat' | 'tom' | 'bell';

/** A sound's line or space and note head on the five-line drum kit staff, and its LilyPond drum name. */
export type KitPlace = {
  step: string;
  octave: number;
  // By MusicXML's names: `normal` is round, `x` a cross.
  head: 'normal' | 'x' | 'diamond' | 'triangle';
  lilypondName: string;
  // Which notes here read back as this sound: those with its own head, or also those with a head no
  // sound has here. Left out when another sound is written the same and reads back instead.
  reads?: 'own-head' | 'any-head';
  // A one-line percussion staff doesn't read this place.
  isOnKitStaffOnly?: true;
};

/** A sound's General MIDI drum keys: the one a file gets, and those that read back as this sound. Sounds may write the same key, but only one reads it. */
export type DrumKeys = { writes: number; reads: number[] };

/** How files write a sound of the kit, by its full instrument name. One with no `place` isn't on the drum kit staff; one with no `midi` has no key near it. */
export type WrittenDrum = { instrument: string; place?: KitPlace; midi?: DrumKeys };

/** The `drums.names` service: the words for each sound of the kit, its kind of drum, and how sheet music and MIDI files write it. */
export type DrumsNamesService = {
  /** The name of a kit sound or noise in the language shown, by its full instrument name: `drums.snare` gives "snare drum". Any other name comes back as it is. */
  nameOf(instrument: string): string;
  /** The kind of drum a kit sound is, by its full instrument name: `drums.soft-snare` is a `snare`. Undefined for any other sound. */
  kindOf(instrument: string): DrumKind | undefined;
  /** How files write each sound of the kit, for the score plugin and Import Music. */
  listWritten(): readonly WrittenDrum[];
};
