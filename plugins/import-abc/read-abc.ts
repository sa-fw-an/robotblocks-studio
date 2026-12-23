import type {
  ImportedNote,
  ImportedPart,
  NamedSong,
  PlayedBars,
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

function voicePart(voice: AbcVoice, notes: ImportedNote[], tools: ReaderTools): ImportedPart {
  const instrument = voice.isDrums ? '' : tools.instrumentOf(voice.midi.program ?? DEFAULT_PROGRAM);
  return { name: voice.name, instrument, isDrums: voice.isDrums, notes };
}

/** One ABC tune as a song: a part for each voice that plays notes, with the header's tempo, meter
 * and key, then every voice's changes, at their times, and a pickup if the tune starts with one. Undefined when it would play too long. */
function readTune(tune: AbcTune, tools: ReaderTools, longRests: LongRests): NamedSong | undefined {
  const header = readHeader(tune.headerLines);
  const voices = readBody(header, tune.bodyLines, tools, longRests);
  const played: PlayedBars[] = [];
  for (const { bars } of voices) {
    const order = tools.playOrder(bars.map((bar) => bar.repeat));
    if (order === undefined) return undefined;
    played.push({ bars, order });
  }
  const timed = tools.timeBars(played, header.changes);
  return {
    title: header.title,
    song: {
      changes: [...timed.changes, ...pickupOf(header, voices[0])],
      parts: voices
        .map((voice, index) => voicePart(voice, timed.notes[index] ?? [], tools))
        .filter((part) => part.notes.length > 0),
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
