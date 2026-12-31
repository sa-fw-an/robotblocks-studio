import { makeFraction } from '@rbs/plugin-api';
import type {
  ImportedNote,
  ImportedPart,
  ImportedSong,
  ImportSongService,
  SongChange,
  SongsRead,
} from '../import-song/services';
import { exactSteps, FINE_CLOSENESS_STEPS, stepsToWholeNotes, wideStepOf } from './grid-steps';
import { findParts } from './midi-parts';
import type { MidiChange, MidiPart } from './midi-parts';
import { hasTooManyAtOnce, placeNotes } from './note-places';
import type { NotePlace } from './note-places';
import { readMidi } from './read-midi';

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
const HIGHEST_VELOCITY = 127;
const LOUDEST_VOLUME = 100;
const VOLUME_STEP = 10;

// A key signature with more than 7 sharps or flats, or a meter with no beats, is left out.
function songChange(change: MidiChange, ticksPerQuarter: number): SongChange[] {
  const at = stepsToWholeNotes(wideStepOf(change.tick, ticksPerQuarter));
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

// Velocity 1 to 127 becomes a volume to the nearest 10. Notes played by hand differ a little each
// time, and a step nobody hears would only fill the project with volume blocks.
function volumeOf(velocity: number): number {
  const volume = Math.round((velocity / HIGHEST_VELOCITY) * (LOUDEST_VOLUME / VOLUME_STEP));
  return Math.max(volume, 1) * VOLUME_STEP;
}

/** A part of the file, and where on the grid each of its notes goes. */
type PlacedPart = { part: MidiPart; places: NotePlace[] };

function songPart({ part, places }: PlacedPart, generalMidi: GeneralMidi): ImportedPart {
  const notes = part.notes.flatMap((note, index): ImportedNote[] => {
    const place = places[index];
    if (place === undefined) return [];
    const placed = {
      start: stepsToWholeNotes(place.start),
      length: stepsToWholeNotes(place.end - place.start),
      key: note.key,
      volume: volumeOf(note.velocity),
    };
    return [part.isDrum ? { ...placed, drum: generalMidi.drumOf(note.key) } : placed];
  });
  const instrument = part.isDrum ? '' : generalMidi.instrumentOf(part.program);
  return { name: part.name, instrument, isDrums: part.isDrum, notes };
}

// Whether a note starts too far from every line of the grid to sound where the file has it.
function hasMovedNotes({ part, places }: PlacedPart, ticksPerQuarter: number): boolean {
  return places.some(({ start }, index) => {
    const played = exactSteps(part.notes[index]?.start ?? 0, ticksPerQuarter);
    return Math.abs(start - played) > FINE_CLOSENESS_STEPS;
  });
}

/** Reads a MIDI file's bytes as one song for Import Music, or the text key of what is wrong with the file.
 * It has one part for each channel of each track that plays notes, its times on the grid, its programs and drum keys as our instruments and kit sounds. */
export function readMidiSongs(bytes: Uint8Array, generalMidi: GeneralMidi): SongsRead {
  const read = readMidi(bytes);
  if ('problem' in read) return read;
  const { ticksPerQuarter, parts, changes } = findParts(read.file);
  const placed = parts.map((part) => ({ part, places: placeNotes(part, ticksPerQuarter) }));
  // A drum is never held, so drums never need more stacks.
  if (placed.some(({ part, places }) => !part.isDrum && hasTooManyAtOnce(places))) {
    return { problem: 'broken' };
  }
  const song: ImportedSong = {
    changes: [...MIDI_START, ...changes].flatMap((change) => songChange(change, ticksPerQuarter)),
    parts: placed.map((part) => songPart(part, generalMidi)),
  };
  const isMoved = placed.some((part) => hasMovedNotes(part, ticksPerQuarter));
  return { songs: [{ title: '', song, hasMovedNotes: isMoved }] };
}
