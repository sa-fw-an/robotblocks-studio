import { endOfNotes, SAME_TIME_SECONDS } from './song';
import type { PlayedBar } from '../music/services';
import type { PracticeSong } from './song';

/** Bars in a row, by their numbers: `first` to `last`, both played. */
export type BarRange = { first: number; last: number };

type Timed = { at: number };

// Moves what starts inside the piece so it starts `shift` seconds later.
function moveInside<Item extends Timed>(
  items: readonly Item[],
  from: number,
  to: number,
  shift: number,
) {
  return items
    .filter(({ at }) => at >= from - SAME_TIME_SECONDS && at < to - SAME_TIME_SECONDS)
    .map((item) => ({ ...item, at: item.at + shift }));
}

function barsOf(bars: readonly PlayedBar[], { first, last }: BarRange): PlayedBar[] {
  return bars.filter(({ number }) => number >= first && number <= last);
}

/** A song of only these bars, one range after another, with one quiet bar between two ranges to get ready in. */
export function cutSong(song: PracticeSong, ranges: readonly BarRange[]): PracticeSong {
  const cut: PracticeSong = { ...song, notes: [], sounds: [], bars: [], startAt: 0, endAt: 0 };
  let nextAt = 0;
  for (const range of ranges) {
    const bars = barsOf(song.bars, range);
    const [first] = bars;
    const last = bars.at(-1);
    if (first === undefined || last === undefined) continue;
    if (nextAt > 0) nextAt += first.seconds;
    const from = first.at;
    const to = last.at + last.seconds;
    const shift = nextAt - from;
    cut.bars.push(...moveInside(bars, from, to, shift));
    cut.notes.push(...moveInside(song.notes, from, to, shift));
    cut.sounds.push(...moveInside(song.sounds, from, to, shift));
    nextAt += to - from;
  }
  return { ...cut, endAt: endOfNotes(cut.notes) };
}
