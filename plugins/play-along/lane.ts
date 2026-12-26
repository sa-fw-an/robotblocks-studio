import type { SongNote } from './song';

/** How the picture places times: its height and the height of the line in pixels, how many pixels a second of song takes, and the song time now. */
export type LaneView = {
  height: number;
  lineTop: number;
  pixelsPerSecond: number;
  songTime: number;
  // The song time that stands still at the line's height. Notes move when it follows the song, and the line moves when it stays.
  anchor: number;
};

/** What of the song is seen: the song times at the top and the bottom edge. */
export type SeenTimes = { from: number; to: number };

const SHORTEST_SEEN_SECONDS = 1.5;
const LONGEST_SEEN_SECONDS = 5;
// About this many notes one after another are above the line, near enough to read ahead.
const NOTES_SEEN = 8;
// Notes that passed the line stay in sight a moment, to show how they went.
const ROOM_BELOW_SHARE = 0.16;
// A still picture turns to its next page here, so there is always something left to read ahead.
const PAGE_SHARE = 0.6;

/** How many seconds of song to show above the line: fewer for quick music, so its notes stay big enough to read. */
export function secondsSeen(notes: readonly SongNote[]): number {
  const gaps = notes
    .slice(1)
    .map(({ at }, index) => at - (notes[index]?.at ?? 0))
    .filter((gap) => gap > 0)
    .toSorted((left, right) => left - right);
  const usual = gaps[Math.floor(gaps.length / 2)] ?? 1;
  return Math.min(Math.max(usual * NOTES_SEEN, SHORTEST_SEEN_SECONDS), LONGEST_SEEN_SECONDS);
}

/** The picture at this moment. With less motion asked for, the notes stand still and the line climbs to them, a page at a time. */
export function laneView(
  height: number,
  seconds: number,
  songTime: number,
  isStill: boolean,
): LaneView {
  const lineTop = Math.round(height * (1 - ROOM_BELOW_SHARE));
  const pixelsPerSecond = lineTop / seconds;
  const pageSeconds = seconds * PAGE_SHARE;
  const page = Math.floor(songTime / pageSeconds) * pageSeconds;
  return { height, lineTop, pixelsPerSecond, songTime, anchor: isStill ? page : songTime };
}

/** Where a song time is, in pixels from the top. Later is higher. */
export function topOf({ lineTop, anchor, pixelsPerSecond }: LaneView, at: number): number {
  return lineTop - (at - anchor) * pixelsPerSecond;
}

/** The song times in sight. */
export function seenTimes({ height, lineTop, anchor, pixelsPerSecond }: LaneView): SeenTimes {
  return {
    from: anchor - (height - lineTop) / pixelsPerSecond,
    to: anchor + lineTop / pixelsPerSecond,
  };
}
