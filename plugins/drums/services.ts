/** The `drums.names` service: the words for each sound of the kit, for the Live score and the sheet music exporters (11 §6.4). */
export type DrumsNamesService = {
  /** The name of a kit sound or noise in the language shown, by its full instrument name: `drums.snare` gives "snare drum". Any other name comes back as it is. */
  nameOf(instrument: string): string;
};
