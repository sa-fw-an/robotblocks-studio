import { addFractions, fractionToNumber, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { isPowerOfTwoValue, noteHeadsFor } from './note-heads';
import { restHeadsIn } from './rest-heads';
import type {
  NoteMarks,
  NoteSource,
  ScoreChange,
  ScoreDrum,
  ScoreLyric,
  ScoreMeter,
  ScorePitch,
  ScoreTuplet,
  WrittenNote,
} from './services';

/** One note or rest of a part before it is written: what sounds, for how long in whole notes, and what changed just before it. */
export type ScoreEvent = {
  pitches: ScorePitch[];
  drums: ScoreDrum[];
  length: Fraction;
  change?: ScoreChange;
  marks?: NoteMarks;
  lyrics?: ScoreLyric[];
  source?: NoteSource;
  // The places in `pitches` of a chord's pitches tied to the next event on their own.
  tiedPitches?: number[];
  // It is tied on whole: its one pitch is held on, or it is a piece of a note cut at another part's bar line.
  isTiedToNext?: boolean;
  // Only on a note cut at the bar lines of another part: it starts a bar.
  isBarStart?: boolean;
};

/** The odd part of a length's bottom: 3 for 1/12, 1 for 1/8. More than 1 means the note is in a tuplet. */
export function tupletSize(length: Fraction): number {
  let odd = length.bottom;
  while (odd % 2 === 0) odd /= 2;
  return odd;
}

// 3 notes in the time of 2, 5 or 7 in the time of 4: the largest power of two below.
function normalCount(actual: number): number {
  return 2 ** Math.floor(Math.log2(actual));
}

/** True for an event with nothing to sound. */
export function isRest(event: ScoreEvent): boolean {
  return event.pitches.length === 0 && event.drums.length === 0;
}

/** Writes `length` of an event as note heads, tied when it needs several. Rests are never tied. */
export function writeEvent(
  event: ScoreEvent,
  length: Fraction,
  tuplet?: ScoreTuplet,
): WrittenNote[] {
  // In a tuplet, 3 written eighths last as long as 2 real ones.
  const toReal =
    tuplet === undefined ? makeFraction(1, 1) : makeFraction(tuplet.normal, tuplet.actual);
  const heads = noteHeadsFor(multiplyFractions(length, makeFraction(toReal.bottom, toReal.top)));
  return heads.map((head, index) => ({
    pitches: event.pitches,
    drums: event.drums,
    value: head.value,
    dots: head.dots,
    length: multiplyFractions(head.length, toReal),
    isTiedToNext: !isRest(event) && index < heads.length - 1,
    ...(tuplet === undefined ? {} : { tuplet }),
  }));
}

/** Writes `length` of a rest that starts `start` into a bar of `barLength` in `meter`: a whole bar is one whole-bar rest, any other rest shows the beats. */
export function writeRest(
  length: Fraction,
  start: Fraction,
  barLength: Fraction,
  meter: ScoreMeter,
): WrittenNote[] {
  const rest = { pitches: [], drums: [], isTiedToNext: false };
  if (start.top === 0 && length.top === barLength.top && length.bottom === barLength.bottom) {
    return [{ ...rest, value: makeFraction(1, 1), dots: 0, length, isWholeBarRest: true }];
  }
  return restHeadsIn(start, length, meter).map((head) => ({
    ...rest,
    value: head.value,
    dots: head.dots,
    length: head.length,
  }));
}

/** The markings that go on a note's last head: the end of a slur or hairpin. */
export function endMarks(marks: NoteMarks | undefined): NoteMarks {
  return {
    ...(marks?.slur === 'end' ? { slur: marks.slur } : {}),
    ...(marks?.hairpinEnd === undefined ? {} : { hairpinEnd: marks.hairpinEnd }),
  };
}

/** The markings that go on a note's first head: all but the end of a slur or hairpin. */
export function startMarks(marks: NoteMarks | undefined): NoteMarks {
  const starts: NoteMarks = { ...marks };
  if (starts.slur === 'end') delete starts.slur;
  delete starts.hairpinEnd;
  return starts;
}

// Ties, which reach into the next event, go on the event's last head.
function markLast(last: WrittenNote, { tiedPitches, isTiedToNext, marks }: ScoreEvent): void {
  if (tiedPitches !== undefined) last.tiedPitches = tiedPitches;
  if (isTiedToNext === true) last.isTiedToNext = true;
  const ends = endMarks(marks);
  if (Object.keys(ends).length > 0) last.marks = { ...last.marks, ...ends };
}

function markFirst(first: WrittenNote, { change, marks, lyrics }: ScoreEvent): void {
  if (change !== undefined) first.change = change;
  if (lyrics !== undefined) first.lyrics = lyrics;
  const starts = startMarks(marks);
  if (Object.keys(starts).length > 0) first.marks = starts;
}

/** Puts an event's change, markings and lyrics on the note heads written for it: all on the first head, but the end of a slur or hairpin, and the ties of single pitches, on the last. */
export function markHeads(heads: readonly WrittenNote[], event: ScoreEvent): void {
  const [first, last] = [heads[0], heads.at(-1)];
  if (first === undefined || last === undefined) return;
  markFirst(first, event);
  markLast(last, event);
}

/** Gives each note head written for an event its share of the event's time, for the Live score: heads in order, from the event's start. */
export function timeHeads(heads: readonly WrittenNote[], event: ScoreEvent): void {
  const source = event.source;
  if (source === undefined) return;
  const eventLength = fractionToNumber(event.length);
  let done = 0;
  for (const head of heads) {
    const share = fractionToNumber(head.length) / eventLength;
    head.source = {
      ...source,
      at: source.at + (done / eventLength) * source.seconds,
      seconds: share * source.seconds,
    };
    done += fractionToNumber(head.length);
  }
}

// A tuplet closes once its notes add up to a plain value, like three 1/12 notes making 1/4.
/** How many events from `first` on make one tuplet: same tuplet size, until they add up to a plain value. */
export function tupletGroupSize(events: readonly ScoreEvent[], first: number): number {
  const size = tupletSize(events[first]?.length ?? makeFraction(1, 1));
  let total = makeFraction(0, 1);
  let count = 0;
  for (const event of events.slice(first)) {
    if (tupletSize(event.length) !== size) break;
    // A new meter starts a new bar, so it ends the tuplet too.
    if (count > 0 && (event.change?.meter !== undefined || event.isBarStart === true)) break;
    total = addFractions(total, event.length);
    count += 1;
    if (isPowerOfTwoValue(total)) break;
  }
  return count;
}

function placeIn(index: number, count: number): ScoreTuplet['place'] {
  if (count === 1) return 'only';
  if (index === 0) return 'first';
  return index === count - 1 ? 'last' : 'middle';
}

/** Writes a group of tuplet events. The first note head carries `first`, the last `last`. */
export function writeTuplet(events: readonly ScoreEvent[]): WrittenNote[] {
  const actual = tupletSize(events[0]?.length ?? makeFraction(1, 1));
  const normal = normalCount(actual);
  const notes = events.flatMap((event) => {
    const heads = writeEvent(event, event.length, { actual, normal, place: 'middle' });
    markHeads(heads, event);
    timeHeads(heads, event);
    return heads;
  });
  return notes.map((note, index) => ({
    ...note,
    tuplet: { actual, normal, place: placeIn(index, notes.length) },
  }));
}
