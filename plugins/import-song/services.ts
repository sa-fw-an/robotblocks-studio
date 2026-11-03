import type { Fraction } from '@rbs/plugin-api';
import type { NewBlock } from '../tools/services';

/** A pitch as the `music.pitch` slot saves it, like `{ name: 'fa#', octave: 4 }`. */
export type SongPitch = { name: string; octave: number };

/** One note of an imported part. Times are exact fractions of a whole note from the start of the song. */
export type ImportedNote = {
  start: Fraction;
  length: Fraction;
  // The MIDI key number, 60 for middle C, so notes of one pitch are known as one, however spelled.
  key: number;
  // The pitch as the file spells it. Without it, the pitch is spelled by the song's key.
  pitch?: SongPitch;
  // In a drum part: the kit sound, as a drum slot saves it, like `snare`.
  drum?: string;
};

/** One part of an imported song: it becomes one Start stack. */
export type ImportedPart = {
  // The part's name in the file, or ''.
  name: string;
  // Our full instrument name, like `sound.violin`. A drum part has none.
  instrument: string;
  isDrums: boolean;
  notes: ImportedNote[];
};

/** A tempo (in quarter notes a minute), meter or key, from a time in whole notes on. */
export type SongChange = { at: Fraction } & (
  | { kind: 'tempo'; quartersPerMinute: number }
  | { kind: 'meter'; beats: number; beatValue: Fraction }
  | { kind: 'key'; key: { tonic: string; mode: string } }
);

/** A song read from any music file, in one shape the same for every file type. */
export type ImportedSong = { changes: SongChange[]; parts: ImportedPart[] };

/** A part's Start stacks, one for each voice, and how many blocks they are, to warn before a big import. */
export type PartStacks = { stacks: NewBlock[]; blockCount: number };

/** The `import-song` service: turns a song read from a music file into blocks, the same way for every file type. */
export type ImportSongService = {
  /** The Start stacks of each part, in the parts' order: one for each voice of the part, so all play together at Play. */
  partStacks(song: ImportedSong): PartStacks[];
};
