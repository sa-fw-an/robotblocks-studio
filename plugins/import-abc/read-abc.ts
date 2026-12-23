import { addFractions, makeFraction } from '@rbs/plugin-api';
import type {
  ImportedNote,
  ImportedPart,
  NamedSong,
  SongChange,
  SongsRead,
} from '../import-song/services';
import { readBody } from './abc-body';
import type { LongRests } from './abc-body';
import { readHeader } from './abc-header';
import { pickupOf } from './abc-pickup';
import { splitTunes } from './abc-text';
import type { AbcTune } from './abc-text';
import type { AbcVoice, ReaderTools } from './abc-voice';

// A voice that names no MIDI program plays the piano, General MIDI's program 0.
const DEFAULT_PROGRAM = 0;
// More bars of long rests than this in one file are a broken file.
const MOST_LONG_REST_BARS = 100_000;

/** A voice's notes and changes, in played order, timed from the start of the tune. */
type TimedVoice = { voice: AbcVoice; notes: ImportedNote[]; changes: SongChange[] };

// Each bar is placed after the bars played before it, so a repeat plays its bars again. Undefined
// when the voice's repeats would play too long.
function timeVoice(voice: AbcVoice, tools: ReaderTools): TimedVoice | undefined {
  const order = tools.playOrder(voice.bars.map((bar) => bar.repeat));
  if (order === undefined) return undefined;
  const timed: TimedVoice = { voice, notes: [], changes: [] };
  let barStart = makeFraction(0, 1);
  for (const index of order) {
    const bar = voice.bars[index];
    if (bar === undefined) continue;
    for (const note of bar.notes) {
      timed.notes.push({ ...note, start: addFractions(barStart, note.start) });
    }
    for (const change of bar.changes) {
      timed.changes.push({ ...change, at: addFractions(barStart, change.at) });
    }
    barStart = addFractions(barStart, bar.length);
  }
  return timed;
}

function voicePart({ voice, notes }: TimedVoice, tools: ReaderTools): ImportedPart {
  const instrument = voice.isDrums ? '' : tools.instrumentOf(voice.midi.program ?? DEFAULT_PROGRAM);
  return { name: voice.name, instrument, isDrums: voice.isDrums, notes };
}

/** One ABC tune as a song: a part for each voice that plays notes, with the header's tempo, meter
 * and key, then every voice's changes, at their times, and a pickup if the tune starts with one. Undefined when it would play too long. */
function readTune(tune: AbcTune, tools: ReaderTools, longRests: LongRests): NamedSong | undefined {
  const header = readHeader(tune.headerLines);
  const timed: TimedVoice[] = [];
  for (const voice of readBody(header, tune.bodyLines, tools, longRests)) {
    const timedVoice = timeVoice(voice, tools);
    if (timedVoice === undefined) return undefined;
    timed.push(timedVoice);
  }
  return {
    title: header.title,
    song: {
      changes: [
        ...header.changes,
        ...timed.flatMap((voice) => voice.changes),
        ...pickupOf(header, timed[0]?.voice),
      ],
      parts: timed
        .filter((voice) => voice.notes.length > 0)
        .map((voice) => voicePart(voice, tools)),
    },
  };
}

/** Reads an ABC file's bytes (UTF-8) as its tunes, or says it holds none, or that one would play too long. */
export function readAbcSongs(bytes: Uint8Array, tools: ReaderTools): SongsRead {
  const tunes = splitTunes(new TextDecoder().decode(bytes));
  if (tunes.length === 0) return { problem: 'noTune' };
  const songs: NamedSong[] = [];
  const longRests = { barsLeft: MOST_LONG_REST_BARS };
  for (const tune of tunes) {
    const song = readTune(tune, tools, longRests);
    if (song === undefined) return { problem: 'tooLong' };
    songs.push(song);
  }
  return { songs };
}
