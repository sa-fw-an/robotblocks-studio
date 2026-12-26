import type { SongLine } from './song-lines';
import type { SongSyllable } from './song-words';

/** Where a thread is in its song: the last note heard and whether it still sounds, and the run time. */
export type SongPlace = { heard: number; isSounding: boolean; now: number };

/** How a syllable shows: sung already, being sung, or still to come. */
export type SyllableState = 'sung' | 'lit' | 'coming';

// A line gives way to the next one this long after its last word, when a silence follows.
const LINE_REST_SECONDS = 0.6;
// Shorter silences need no count: the singers just breathe.
const COUNTED_SILENCE_SECONDS = 3;

export function syllableState(syllable: SongSyllable, place: SongPlace): SyllableState {
  if (syllable.from > place.heard) return 'coming';
  const isLit = place.isSounding && place.heard <= syllable.to;
  return isLit ? 'lit' : 'sung';
}

// The place of the note a line's first syllable is sung on.
function firstPlace(line: SongLine): number {
  return line.words[0]?.syllables[0]?.from ?? 0;
}

// The next line takes over a little before it starts, or sooner after a silence.
function givesWayAt(line: SongLine, next: SongLine, leadSeconds: number): number {
  return Math.min(next.at - leadSeconds, line.end + LINE_REST_SECONDS);
}

// Until its last syllable is heard a line stays, even when the program is held up; once the next line's first is heard, it goes.
function isLineOver(
  line: SongLine,
  next: SongLine,
  place: SongPlace,
  leadSeconds: number,
): boolean {
  if (place.heard >= firstPlace(next)) return true;
  const lastSyllable = line.words.at(-1)?.syllables.at(-1);
  if (lastSyllable === undefined || place.heard < lastSyllable.from) return false;
  return place.now >= givesWayAt(line, next, leadSeconds);
}

/** The place in `lines` of the line to sing now. */
export function lineNow(lines: readonly SongLine[], place: SongPlace, leadSeconds: number): number {
  const current = lines.findIndex((line, index) => {
    const next = lines[index + 1];
    return next === undefined || !isLineOver(line, next, place, leadSeconds);
  });
  return Math.max(0, current);
}

// The syllable to sing next on a line, and when the one before it ends.
function nextSyllable(line: SongLine, before: SongLine | undefined, heard: number) {
  const syllables = line.words.flatMap((word) => word.syllables);
  const index = syllables.findIndex((syllable) => syllable.from > heard);
  const next = syllables[index];
  if (next === undefined) return undefined;
  return { at: next.at, silentFrom: syllables[index - 1]?.end ?? before?.end ?? 0 };
}

/** The whole seconds until singing starts again, in a long silence; undefined while someone sings or will soon. */
export function secondsToWait(
  lines: readonly SongLine[],
  { heard, now }: SongPlace,
  current: number,
): number | undefined {
  const line = lines[current];
  const next = line === undefined ? undefined : nextSyllable(line, lines[current - 1], heard);
  if (next === undefined) return undefined;
  if (next.at - next.silentFrom < COUNTED_SILENCE_SECONDS || now < next.silentFrom) {
    return undefined;
  }
  const seconds = Math.ceil(next.at - now);
  return seconds > 0 ? seconds : undefined;
}
