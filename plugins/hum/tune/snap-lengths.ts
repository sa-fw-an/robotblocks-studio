import type { HeardNote } from '../listen/round-to-keys';
import { median } from '../median';

/** A note of the tune, ready to write: its key in semitones above C0 (none for a rest) and its length in sixteenth notes. */
export type TuneNote = { semitone: number | undefined; sixteenths: number };

const SECONDS_PER_MINUTE = 60;
const SIXTEENTHS_PER_BEAT = 4;
// Notes land on eighth notes, two sixteenths, unless one is clearly shorter than that.
const EIGHTH = 2;
/** Notes closer together than this many sixteenths are a sixteenth apart, not an eighth. */
export const SHORT = 1.4;

/** How many seconds a sixteenth note lasts at this tempo, in quarter notes a minute. */
export function sixteenthSeconds(bpm: number): number {
  return SECONDS_PER_MINUTE / bpm / SIXTEENTHS_PER_BEAT;
}

/** The times from each note's start to the next one's, in sixteenth notes at this tempo. */
export function startGaps(notes: readonly HeardNote[], bpm: number): number[] {
  return notes.slice(1).map((note, index) => {
    const before = notes[index]?.start ?? 0;
    return (note.start - before) / sixteenthSeconds(bpm);
  });
}

// Each gap as whole sixteenths. Every note starts on an eighth note, but for the short ones and the note before each.
function snapGaps(gaps: readonly number[]): number[] {
  let place = 0;
  return gaps.map((gap, index) => {
    const isByShort = gap < SHORT || (gaps[index + 1] ?? EIGHTH) < SHORT;
    const grid = isByShort ? 1 : EIGHTH;
    // However short, a note keeps at least a sixteenth, so none is lost.
    const next = Math.max(place + 1, Math.round((place + gap) / grid) * grid);
    const length = next - place;
    place = next;
    return length;
  });
}

// How long each note sounded before the silence after it, in sixteenths.
function soundedSixteenths(note: HeardNote, bpm: number): number {
  return (note.end - note.start) / sixteenthSeconds(bpm);
}

// The short silence that usually follows a note, like a breath or the "d" of "da da".
function usualBreath(notes: readonly HeardNote[], gaps: readonly number[], bpm: number): number {
  const silences = gaps.map((gap, index) => {
    const note = notes[index];
    return note === undefined ? 0 : gap - soundedSixteenths(note, bpm);
  });
  return Math.min(EIGHTH, median(silences));
}

// The last note has no note after it, so it lasts as long as it sounded, on an eighth note.
function lastLength(sounded: number): number {
  return Math.max(EIGHTH, Math.round(sounded / EIGHTH) * EIGHTH);
}

/** The heard notes as note values at this tempo. A silence of a beat or more is a rest; a shorter one belongs to the note before it. */
export function snapLengths(notes: readonly HeardNote[], bpm: number): TuneNote[] {
  const gaps = startGaps(notes, bpm);
  const lengths = snapGaps(gaps);
  const breath = usualBreath(notes, gaps, bpm);
  return notes.flatMap((note, index): TuneNote[] => {
    const { semitone } = note;
    const sounded = soundedSixteenths(note, bpm) + breath;
    const length = lengths[index] ?? lastLength(sounded);
    const silence = (gaps[index] ?? sounded) - sounded;
    const rest = Math.round(silence / SIXTEENTHS_PER_BEAT) * SIXTEENTHS_PER_BEAT;
    if (rest <= 0 || rest >= length) return [{ semitone, sixteenths: length }];
    return [
      { semitone, sixteenths: length - rest },
      { semitone: undefined, sixteenths: rest },
    ];
  });
}
