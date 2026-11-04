import type { LiveScore } from './live-score';

/** How wide one second of run time is drawn, in pixels. */
export const PIXELS_PER_SECOND = 100;

// Room before the first note for the key and time signatures, then its accidental (11 §6.4).
const START_PIXELS = 100;

/** Where a staff's key and time signatures start, in pixels from the timeline's start. */
export const SIGNATURES_X = 8;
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

/** Where the music ends along the timeline: the last note's end or the last move, in pixels. */
export function musicEndX(score: LiveScore): number {
  return timeX(lastTime(score));
}

/** How wide the whole timeline is drawn, in pixels. */
export function timelineWidth(score: LiveScore): number {
  return musicEndX(score) + END_PIXELS;
}
