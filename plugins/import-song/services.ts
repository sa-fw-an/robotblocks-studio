import type { Fraction } from '@rbs/plugin-api';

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

/** One song of a file, with its title ('' when the file gives none). Most files hold one song. */
export type NamedSong = { title: string; song: ImportedSong };

/** The songs of a file, or a text key of the reader's plugin that says what is wrong with the file. */
export type SongsRead = { songs: NamedSong[] } | { problem: string };

/** A file type Import Music can read, added by the plugin that reads it, like MIDI files by `import-midi`. */
export type SongReader = {
  // The file name endings it reads, small letters with the dot, like `.mid`.
  extensions: string[];
  /** Reads a file's bytes. The file is the user's own, so a broken file gives a problem, never an error. */
  read(bytes: Uint8Array): SongsRead;
  /** The words of one of the reader plugin's text keys, for its problems. */
  findText(key: string): string;
  /** Says one of the reader plugin's text keys out loud, for its problems. */
  announce(key: string): void;
};

/** The `import-song` service: the one Import Music window and the one way to write blocks, for every file type. */
export type ImportSongService = {
  /** Adds a file type to Import Music. Called in the reader plugin's `start`. */
  addReader(reader: SongReader): void;
  /** Every file type added so far, for the window. */
  listReaders(): SongReader[];
  /** Our nearest instrument for a General MIDI program (0 to 127), like `sound.violin` for 40. */
  instrumentOf(program: number): string;
  /** The nearest kit sound for a General MIDI drum key, like `snare` for 38. */
  drumOf(key: number): string;
};
