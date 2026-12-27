import { nameKey } from '@rbs/plugin-api';
import type { PlayedBar } from '../music/services';
import type { Box, Row } from './read-rows';
import { SAME_TIME_SECONDS } from './song-times';

/** Where a box is on the timeline, in seconds. `isGuess` is true when how long it lasts isn't known. */
export type Span = { box: Box; at: number; seconds: number; isGuess: boolean };

/** A mark of the ruler: where a bar, or a second of a song without notes, starts. */
export type Mark = { at: number; label: string };

// How long a box is drawn when nothing says how long it lasts, as it plays on or was never reached.
const GUESSED_BARS = 4;
const GUESSED_SECONDS = 8;
// The least room between two numbers of the ruler, in pixels.
const LABEL_ROOM = 44;

// A part nobody has timed yet, like a copy, is as long as another box that plays it.
function timePartOnce(rows: readonly Row[]): Map<string, number> {
  const known = new Map<string, number>();
  for (const { parts, times, length } of rows.flatMap(({ boxes }) => boxes)) {
    const [name] = parts;
    if (name === undefined || parts.length > 1 || typeof length !== 'number' || times === 0)
      continue;
    known.set(nameKey(name), length / times);
  }
  return known;
}

function knownSeconds(box: Box, timeOnce: ReadonlyMap<string, number>): number | undefined {
  if (typeof box.length === 'number') return box.length;
  if (box.length !== undefined || box.parts.length === 0) return undefined;
  const each = box.parts.map((name) => timeOnce.get(nameKey(name)));
  if (!each.every((seconds) => seconds !== undefined)) return undefined;
  return box.times * each.reduce((sum, seconds) => sum + seconds, 0);
}

/** Lays each row's boxes one after another from the song's start, as they play. */
export function layOutRows(rows: readonly Row[], bars: readonly PlayedBar[]): Span[][] {
  const timeOnce = timePartOnce(rows);
  const [firstBar] = bars;
  const guess = firstBar === undefined ? GUESSED_SECONDS : firstBar.seconds * GUESSED_BARS;
  return rows.map(({ boxes }) => {
    let at = 0;
    return boxes.map((box) => {
      const known = knownSeconds(box, timeOnce);
      const span = { box, at, seconds: known ?? guess, isGuess: known === undefined };
      at += span.seconds;
      return span;
    });
  });
}

/** Where the last box of the song ends, in seconds. */
export function endOfSong(spans: readonly (readonly Span[])[]): number {
  return Math.max(0, ...spans.flat().map(({ at, seconds }) => at + seconds));
}

function everySecond(end: number): Mark[] {
  return Array.from({ length: Math.ceil(end) }, (_second, at) => ({
    at,
    label: `${String(at)} s`,
  }));
}

/** The ruler's marks up to the song's end, with only as many as have room for their numbers. */
export function rulerMarks(
  bars: readonly PlayedBar[],
  end: number,
  pixelsPerSecond: number,
): Mark[] {
  const all =
    bars.length === 0
      ? everySecond(end)
      : bars.map(({ at, number }) => ({ at, label: String(number) }));
  const marks = all.filter(({ at }) => at < end - SAME_TIME_SECONDS);
  const room = (end * pixelsPerSecond) / Math.max(marks.length, 1);
  let step = 1;
  while (room * step < LABEL_ROOM && step < marks.length) step *= 2;
  return marks.filter((_mark, index) => index % step === 0);
}

/** The numbers of the first and last bar a box plays in. Undefined in a song without bars, and for a box nobody has timed. */
export function barsOf(bars: readonly PlayedBar[], { at, seconds, isGuess }: Span) {
  const first = bars.findLast((bar) => bar.at <= at + SAME_TIME_SECONDS);
  const last = bars.findLast((bar) => bar.at < at + seconds - SAME_TIME_SECONDS);
  if (isGuess || first === undefined || last === undefined) return undefined;
  return { first: first.number, last: last.number };
}

/** The gap of a row nearest to a moment: before the first box whose middle is past it. */
export function gapAt(spans: readonly Span[], seconds: number): number {
  const index = spans.findIndex((span) => span.at + span.seconds / 2 > seconds);
  return index === -1 ? spans.length : index;
}
