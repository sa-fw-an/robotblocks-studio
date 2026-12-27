import type { PlayedBar } from '../music/services';

/** How song time runs: it stands at `songAt` until clock time `clockAt`, then goes on at `speed`, where 1 is as written. */
export type SongLine = { songAt: number; clockAt: number; speed: number };

/** The song time at this clock time. */
export function songTimeAt(line: SongLine, clockTime: number): number {
  return line.songAt + Math.max(0, clockTime - line.clockAt) * line.speed;
}

/** The clock time a song time sounds at. */
export function clockTimeOf(line: SongLine, songTime: number): number {
  return line.clockAt + (songTime - line.songAt) / line.speed;
}

/** The count-in: how many clicks, and how far apart in seconds of song time. */
export type CountIn = { beats: number; beatSeconds: number };

const MOST_BEATS = 6;
const USUAL_BEATS = 4;
// Clicks further apart than this are hard to feel, and closer ones too quick to count.
const LONGEST_BEAT_SECONDS = 1.2;
const SHORTEST_BEAT_SECONDS = 0.3;

// Halves or doubles a beat until it is easy to count.
function clickSeconds(beatSeconds: number): number {
  if (!Number.isFinite(beatSeconds) || beatSeconds <= 0) return 1;
  let seconds = beatSeconds;
  while (seconds > LONGEST_BEAT_SECONDS) seconds /= 2;
  while (seconds < SHORTEST_BEAT_SECONDS) seconds *= 2;
  return seconds;
}

/** One bar of clicks at the song's own beat. A very slow beat is clicked in halves, a very quick one every other time, and a long or odd bar gets 4. */
export function countInFor(
  { beats, seconds }: Omit<PlayedBar, 'at' | 'number'>,
  speed: number,
): CountIn {
  const isCountable = Number.isInteger(beats) && beats > 1 && beats <= MOST_BEATS;
  return {
    beats: isCountable ? beats : USUAL_BEATS,
    beatSeconds: clickSeconds(seconds / beats / speed) * speed,
  };
}
