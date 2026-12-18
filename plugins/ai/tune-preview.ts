import { fractionToNumber } from '@rbs/plugin-api';
import type { ImportedNote, ImportedSong } from '../import-song/services';
import type { PreviewStep } from '../sound/services';

const PREVIEW_CHANNEL = 'ai-tune';
// A part with no instrument of its own plays on the piano, as a new Start stack does.
const DEFAULT_INSTRUMENT = 'sound.piano';
const DEFAULT_VOLUME = 50;
// A tune that names no speed plays at 90 quarter notes a minute.
const DEFAULT_QUARTERS_PER_MINUTE = 90;
const SECONDS_PER_MINUTE = 60;
const QUARTERS_PER_WHOLE = 4;
const A4_KEY = 69;
const A4_HZ = 440;
const KEYS_PER_OCTAVE = 12;

type TimedNote = { start: number; note: ImportedNote; instrument: string };

function hzOf(key: number): number {
  return A4_HZ * 2 ** ((key - A4_KEY) / KEYS_PER_OCTAVE);
}

// The tune's first speed, as seconds a whole note lasts.
function wholeSeconds(song: ImportedSong): number {
  const tempo = song.changes.find((change) => change.kind === 'tempo');
  const quarters = tempo?.kind === 'tempo' ? tempo.quartersPerMinute : DEFAULT_QUARTERS_PER_MINUTE;
  return (QUARTERS_PER_WHOLE * SECONDS_PER_MINUTE) / quarters;
}

// Every tuned note of every part, by when it starts, in whole notes.
function timedNotes(song: ImportedSong): TimedNote[] {
  return song.parts
    .filter((part) => !part.isDrums)
    .flatMap((part) =>
      part.notes.map((note) => ({
        start: fractionToNumber(note.start),
        note,
        instrument: part.instrument === '' ? DEFAULT_INSTRUMENT : part.instrument,
      })),
    );
}

/** The instruments a tune plays on, to load before it plays. */
export function tuneInstruments(song: ImportedSong): string[] {
  return [...new Set(timedNotes(song).map((timed) => timed.instrument))];
}

/** A tune as preview steps for the sound service: one step for each time notes start, lasting until the next. */
export function tuneSteps(song: ImportedSong): PreviewStep[] {
  const whole = wholeSeconds(song);
  const notes = timedNotes(song);
  const starts = [...new Set(notes.map((timed) => timed.start))].toSorted(
    (earlier, later) => earlier - later,
  );
  const end = Math.max(
    0,
    ...notes.map((timed) => timed.start + fractionToNumber(timed.note.length)),
  );
  return starts.map((start, index) => ({
    seconds: ((starts[index + 1] ?? end) - start) * whole,
    hits: [],
    notes: notes
      .filter((timed) => timed.start === start)
      .map(({ note, instrument }) => ({
        channel: PREVIEW_CHANNEL,
        instrument,
        hz: hzOf(note.key),
        length: fractionToNumber(note.length) * whole,
        volume: note.volume ?? DEFAULT_VOLUME,
      })),
  }));
}
