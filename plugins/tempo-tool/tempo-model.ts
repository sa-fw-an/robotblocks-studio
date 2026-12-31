// The same limits as music's tempo blocks.
const LOWEST_TEMPO = 30;
const HIGHEST_TEMPO = 1000;
// The faster and slower buttons change the tempo by a tenth.
const STEP_PART = 0.1;
// Taps further apart than this start a new count, and only the last few taps count.
const TAP_RESET_MILLISECONDS = 2000;
const TAPS_KEPT = 5;
const MILLISECONDS_PER_MINUTE = 60_000;
const SECONDS_PER_MINUTE = 60;

export const DEFAULT_TEMPO = 90;

/** The tempo to click at: one from a project file can be 0 or huge, so it is kept to the limits, as music's blocks do. */
export function clickTempo(bpm: number): number {
  return Math.min(HIGHEST_TEMPO, Math.max(LOWEST_TEMPO, bpm));
}

/** A tempo kept to the limits, in whole beats per minute. */
export function keepTempo(bpm: number): number {
  return clickTempo(Math.round(bpm));
}

export function fasterTempo(bpm: number): number {
  return keepTempo(bpm + Math.max(1, Math.round(bpm * STEP_PART)));
}

export function slowerTempo(bpm: number): number {
  return keepTempo(bpm - Math.max(1, Math.round(bpm * STEP_PART)));
}

/** The taps that count, in page milliseconds, and the tempo they make once there are two. */
export type Taps = { times: number[]; bpm: number | undefined };

/** Adds a tap at `now`: the tempo is a minute over the average gap between the last few taps. */
export function addTap(taps: readonly number[], now: number): Taps {
  const last = taps.at(-1);
  const isNewCount = last === undefined || now - last > TAP_RESET_MILLISECONDS;
  if (isNewCount) return { times: [now], bpm: undefined };
  const times = [...taps, now].slice(-TAPS_KEPT);
  const first = times[0] ?? now;
  const averageGap = (now - first) / (times.length - 1);
  return { times, bpm: keepTempo(MILLISECONDS_PER_MINUTE / averageGap) };
}

/** How long a beat lasts at this tempo, in seconds. */
export function secondsPerBeat(bpm: number): number {
  return SECONDS_PER_MINUTE / bpm;
}

/** How many beats have gone by after this many seconds at this tempo. */
export function beatsGoneBy(seconds: number, bpm: number): number {
  return seconds / secondsPerBeat(bpm);
}

/** Where the metronome's ball is, from 0 (one side) to 1 (the other): it crosses once a beat, then comes back. */
export function ballPlace(beats: number): number {
  const part = beats - Math.floor(beats);
  return Math.floor(beats) % 2 === 0 ? part : 1 - part;
}

// The usual Italian tempo names, each up to (not including) the tempo after it.
const TEMPO_NAMES = [
  { below: 60, name: 'largo' },
  { below: 76, name: 'adagio' },
  { below: 108, name: 'andante' },
  { below: 120, name: 'moderato' },
  { below: 168, name: 'allegro' },
];

/** The name of a tempo, like `andante` for a walking pace. Anything from 168 up is `presto`. */
export function tempoName(bpm: number): string {
  return TEMPO_NAMES.find(({ below }) => bpm < below)?.name ?? 'presto';
}
