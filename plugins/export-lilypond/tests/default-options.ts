import type { LilypondOptions } from '../lilypond-score';

/** The options with every setting left as it starts: no header words but the score's title, MIDI on, no tablature. */
export const DEFAULT_OPTIONS: LilypondOptions = {
  title: '',
  author: '',
  dedication: '',
  copyright: '',
  tagline: '',
  includesMidi: true,
  includesTablature: false,
};
