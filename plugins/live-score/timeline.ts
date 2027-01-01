import type { LiveScore } from './live-score';

/** How wide one second of run time is drawn, in pixels, where nothing needs more room. */
const PIXELS_PER_SECOND = 100;

// Room before the first note for the key and time signatures, then its accidental.
const START_PIXELS = 100;

/** Where a staff's key and time signatures start, in pixels from the timeline's start. */
export const SIGNATURES_X = 8;
// Room after the last note, so the playhead has somewhere to go.
const END_PIXELS = 160;

type TimelinePoint = { seconds: number; x: number };

/** How run time is spaced along the score: points in order, with even spacing from each one to the next, and the usual spacing after the last. */
export type Timeline = readonly TimelinePoint[];

// The room before the first note is never widened.
const LEAD: TimelinePoint = { seconds: -START_PIXELS / PIXELS_PER_SECOND, x: 0 };
const START: TimelinePoint = { seconds: 0, x: START_PIXELS };

/** The timeline with every second as wide as the next. */
export const EVEN_TIMELINE: Timeline = [LEAD, START];

/** A stretch of run time that must be drawn at least this many pixels wide. */
export type NeededRoom = { from: number; to: number; pixels: number };

// The index of the last point at or before a place; 0 for a place before them all.
function pointBefore(timeline: Timeline, isAfter: (point: TimelinePoint) => boolean): number {
  let low = 0;
  let high = timeline.length;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    const point = timeline[middle];
    if (point === undefined || isAfter(point)) high = middle;
    else low = middle;
  }
  return low;
}

// The point a stretch starts from, and how wide a second is drawn there.
function spacingFrom(timeline: Timeline, index: number): { from: TimelinePoint; scale: number } {
  const from = timeline[index] ?? LEAD;
  const next = timeline[index + 1];
  if (next === undefined) return { from, scale: PIXELS_PER_SECOND };
  return { from, scale: (next.x - from.x) / (next.seconds - from.seconds) };
}

/** Where a run time is drawn along the timeline, in pixels from its start. */
export function timeX(timeline: Timeline, seconds: number): number {
  const index = pointBefore(timeline, (point) => point.seconds > seconds);
  const { from, scale } = spacingFrom(timeline, index);
  return from.x + (seconds - from.seconds) * scale;
}

/** The run time drawn at this many pixels from the timeline's start: the other way round from `timeX`. */
export function timeAt(timeline: Timeline, x: number): number {
  const index = pointBefore(timeline, (point) => point.x > x);
  const { from, scale } = spacingFrom(timeline, index);
  return from.seconds + (x - from.x) / scale;
}

// Widens the last part of the points made so far, the same for every second of it.
function widen(points: TimelinePoint[], { from, to, pixels }: NeededRoom): void {
  const start = { seconds: from, x: timeX(points, from) };
  const end = { seconds: to, x: timeX(points, to) };
  const missing = pixels - (end.x - start.x);
  if (missing <= 0) return;
  const after = points.splice(points.findLastIndex((point) => point.seconds < from) + 1);
  const inside = after.filter(({ seconds }) => seconds > from && seconds < to);
  const moved = [...inside, end].map(({ seconds, x }) => ({
    seconds,
    x: x + (missing * (seconds - from)) / (to - from),
  }));
  points.push(start, ...moved);
}

/** The timeline that gives every stretch the room it needs, and draws the rest evenly. */
export function makeTimeline(needed: readonly NeededRoom[]): Timeline {
  const points = [...EVEN_TIMELINE];
  for (const room of needed.toSorted((first, second) => first.to - second.to)) widen(points, room);
  return points;
}

// The run time the last note ends or the last move happens, in seconds.
function lastTime(score: LiveScore): number {
  let last = 0;
  for (const thread of score.threads) {
    for (const note of thread.notes) last = Math.max(last, note.start + note.length);
    for (const move of thread.moves) last = Math.max(last, move.at);
  }
  return last;
}

/** Where the music ends along the timeline: the last note's end or the last move, in pixels. */
export function musicEndX(score: LiveScore, timeline: Timeline): number {
  return timeX(timeline, lastTime(score));
}

/** How wide the whole timeline is drawn, in pixels. */
export function timelineWidth(score: LiveScore, timeline: Timeline): number {
  return musicEndX(score, timeline) + END_PIXELS;
}
