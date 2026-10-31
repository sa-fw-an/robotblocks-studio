import type { LiveScore } from './live-score';

/** How wide one second of run time is drawn, in pixels. */
export const PIXELS_PER_SECOND = 100;

// Room before the first note for its accidental.
const START_PIXELS = 24;
// Room after the last note, so the playhead has somewhere to go.
const END_PIXELS = 160;

/** Where a run time is drawn along the timeline, in pixels from its start. */
export function timeX(seconds: number): number {
  return START_PIXELS + seconds * PIXELS_PER_SECOND;
}

/** The run time drawn at this many pixels from the timeline's start: the other way round from `timeX`. */
export function timeAt(x: number): number {
  return (x - START_PIXELS) / PIXELS_PER_SECOND;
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

/** How wide the whole timeline is drawn, in pixels. */
export function timelineWidth(score: LiveScore): number {
  return timeX(lastTime(score)) + END_PIXELS;
}
