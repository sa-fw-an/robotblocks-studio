import { compareFractions, makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { ImportedSong, SongBar, SongChange, SongsRead } from '../import-song/services';
import { barRepeats } from './bar-repeats';
import { readPartMusic } from './part-music';
import type { PartMusic } from './part-music';
import { pickupOf } from './pickup';
import type { ReaderTools } from './part-reading';
import { scoreText } from './score-file';
import { readScoreRoot, scoreParts, scoreTitle } from './score-parts';

// A score that gives no tempo plays at 120 quarter notes a minute, as notation programs play it.
const DEFAULT_TEMPO = 120;
// A part that names no MIDI program plays the piano, General MIDI's program 0.
const DEFAULT_PROGRAM = 0;
const NO_TIME = makeFraction(0, 1);

// Measure by measure, every part lasts as long as its longest, so the parts keep together.
function measureLengths(parts: readonly PartMusic[]): Fraction[] {
  const lengths: Fraction[] = [];
  for (const part of parts) {
    part.measures.forEach((measure, index) => {
      const longest = lengths[index] ?? NO_TIME;
      lengths[index] = compareFractions(measure.length, longest) > 0 ? measure.length : longest;
    });
  }
  return lengths;
}

// The part's measures at the song's lengths, with an empty one where the part has none.
function fullMeasures(music: PartMusic, lengths: readonly Fraction[]): SongBar[] {
  return lengths.map((length, index) => {
    const measure = music.measures[index];
    return { notes: measure?.notes ?? [], changes: measure?.changes ?? [], length };
  });
}

// The measures play in the first part's repeat order and every part's jumps, as far as the
// longest part goes. Undefined when the repeats would play too long.
function scoreSong(root: Element, tools: ReaderTools): ImportedSong | undefined {
  const parts = scoreParts(root).map((part) => readPartMusic(part, tools));
  const lengths = measureLengths(parts);
  const columns = lengths.map((_length, index) => parts.map((music) => music.part.measures[index]));
  const order = tools.playOrder(barRepeats(columns));
  if (order === undefined) return undefined;
  const startTempo: SongChange = { at: NO_TIME, kind: 'tempo', quartersPerMinute: DEFAULT_TEMPO };
  const played = parts.map((music) => ({ bars: fullMeasures(music, lengths), order }));
  const timed = tools.timeBars(played, [startTempo]);
  return {
    changes: [...timed.changes, ...pickupOf(parts, lengths[0] ?? NO_TIME)],
    parts: parts
      .map((music, index) => ({
        name: music.part.info.name,
        instrument: music.isDrums
          ? ''
          : tools.instrumentOf(music.part.info.program ?? DEFAULT_PROGRAM),
        isDrums: music.isDrums,
        notes: timed.notes[index] ?? [],
      }))
      .filter((part) => part.notes.length > 0),
  };
}

/** Reads a MusicXML file's bytes (`.musicxml`, `.xml`, or compressed `.mxl`) as its one song, or
 * the text key of what is wrong with the file. */
export function readMusicXmlSongs(bytes: Uint8Array, tools: ReaderTools): SongsRead {
  const file = scoreText(bytes);
  if ('problem' in file) return file;
  const read = readScoreRoot(file.text);
  if ('problem' in read) return read;
  const song = scoreSong(read.root, tools);
  if (song === undefined) return { problem: 'tooLong' };
  return { songs: [{ title: scoreTitle(read.root), song }] };
}
