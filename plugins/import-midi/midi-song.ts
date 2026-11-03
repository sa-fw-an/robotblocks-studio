import { makeFraction } from '@rbs/plugin-api';
import type {
  ImportedNote,
  ImportedPart,
  ImportedSong,
  ImportSongService,
  SongChange,
  SongsRead,
} from '../import-song/services';
import { SIXTEENTH_STEPS, stepOf, stepsToWholeNotes } from './grid-steps';
import { findParts } from './midi-parts';
import type { MidiChange, MidiNote, MidiPart } from './midi-parts';
import { readMidi } from './read-midi';
import type { MidiFile } from './read-midi';

/** The General MIDI tables of the `import-song` service: programs to our instruments, drum keys to kit sounds. */
export type GeneralMidi = Pick<ImportSongService, 'instrumentOf' | 'drumOf'>;

const MICROSECONDS_PER_MINUTE = 60_000_000;
// A file with no tempo, meter or key plays at 120 a minute, in 4/4, in C major, as the MIDI rules say.
const MIDI_START: MidiChange[] = [
  { kind: 'tempo', tick: 0, microsecondsPerQuarter: 500_000 },
  { kind: 'meter', tick: 0, numerator: 4, denominator: 4 },
  { kind: 'key', tick: 0, sharps: 0, isMinor: false },
];
// The major and the minor key with each number of sharps, from 7 flats (-7) to 7 sharps.
const MAJOR_KEYS = 'Cb Gb Db Ab Eb Bb F C G D A E B F# C#'.split(' ');
const MINOR_KEYS = 'Ab Eb Bb F C G D A E B F# C# G# D# A#'.split(' ');
const MOST_SHARPS = 7;
// A meter's bottom number is a power of 2; past 64 it is a broken file, not music.
const LARGEST_METER_BOTTOM = 64;

// A key signature with more than 7 sharps or flats, or a meter with no beats, is left out.
function songChange(change: MidiChange, ticksPerQuarter: number): SongChange[] {
  const at = stepsToWholeNotes(stepOf(change.tick, ticksPerQuarter));
  if (change.kind === 'tempo') {
    return [
      {
        at,
        kind: 'tempo',
        quartersPerMinute: MICROSECONDS_PER_MINUTE / change.microsecondsPerQuarter,
      },
    ];
  }
  if (change.kind === 'meter') {
    const { numerator, denominator } = change;
    if (numerator < 1 || denominator > LARGEST_METER_BOTTOM) return [];
    return [{ at, kind: 'meter', beats: numerator, beatValue: makeFraction(1, denominator) }];
  }
  const tonic = (change.isMinor ? MINOR_KEYS : MAJOR_KEYS)[change.sharps + MOST_SHARPS];
  if (tonic === undefined) return [];
  return [{ at, kind: 'key', key: { tonic, mode: change.isMinor ? 'minor' : 'major' } }];
}

// Each note's start and end go to the grid, and it lasts at least a 1/16 note.
function songNote(
  note: MidiNote,
  part: MidiPart,
  ticksPerQuarter: number,
  generalMidi: GeneralMidi,
): ImportedNote {
  const start = stepOf(note.start, ticksPerQuarter);
  const end = Math.max(stepOf(note.end, ticksPerQuarter), start + SIXTEENTH_STEPS);
  const placed = {
    start: stepsToWholeNotes(start),
    length: stepsToWholeNotes(end - start),
    key: note.key,
  };
  return part.isDrum ? { ...placed, drum: generalMidi.drumOf(note.key) } : placed;
}

function songPart(part: MidiPart, ticksPerQuarter: number, generalMidi: GeneralMidi): ImportedPart {
  return {
    name: part.name,
    instrument: part.isDrum ? '' : generalMidi.instrumentOf(part.program),
    isDrums: part.isDrum,
    notes: part.notes.map((note) => songNote(note, part, ticksPerQuarter, generalMidi)),
  };
}

/** A MIDI file as a song to import: one part for each channel of each track that plays notes,
 * its times on the grid, its programs and drum keys as our instruments and kit sounds. */
export function midiSong(file: MidiFile, generalMidi: GeneralMidi): ImportedSong {
  const { ticksPerQuarter, parts, changes } = findParts(file);
  return {
    changes: [...MIDI_START, ...changes].flatMap((change) => songChange(change, ticksPerQuarter)),
    parts: parts.map((part) => songPart(part, ticksPerQuarter, generalMidi)),
  };
}

/** Reads a MIDI file's bytes as one song for Import Music, or the text key of what is wrong with the file. */
export function readMidiSongs(bytes: Uint8Array, generalMidi: GeneralMidi): SongsRead {
  const read = readMidi(bytes);
  if ('problem' in read) return read;
  return { songs: [{ title: '', song: midiSong(read.file, generalMidi) }] };
}
