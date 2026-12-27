/** The kinds of drum a person tells apart by ear. A cymbal is a `bell`. */
export type DrumKind = 'kick' | 'snare' | 'clap' | 'hi-hat' | 'tom' | 'bell';

/** The `drums.names` service: the words for each sound of the kit, for the Live score and the sheet music exporters, and its kind of drum. */
export type DrumsNamesService = {
  /** The name of a kit sound or noise in the language shown, by its full instrument name: `drums.snare` gives "snare drum". Any other name comes back as it is. */
  nameOf(instrument: string): string;
  /** The kind of drum a kit sound is, by its full instrument name: `drums.soft-snare` is a `snare`. Undefined for any other sound. */
  kindOf(instrument: string): DrumKind | undefined;
};
