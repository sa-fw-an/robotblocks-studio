import { findNextNote } from '../judge';
import type { Piano } from '../piano';
import type { Player } from '../player';

/** Scrolls a piano wider than its window so the next note's key is in sight, with that key in the middle. While it is in sight nothing moves. */
export function showNextNote(player: Player, piano: Piano, scroller: HTMLElement | null): void {
  if (scroller === null || scroller.scrollWidth <= scroller.clientWidth) return;
  const { song, results } = player.practice;
  const next = findNextNote(song.notes, results);
  const key = piano.keys.find((each) => each.key === next?.key);
  if (key === undefined) return;
  const whiteWidth = scroller.scrollWidth / piano.whiteCount;
  const left = key.left * whiteWidth;
  const right = left + key.width * whiteWidth;
  const isInSight =
    left >= scroller.scrollLeft && right <= scroller.scrollLeft + scroller.clientWidth;
  if (!isInSight) scroller.scrollLeft = (left + right - scroller.clientWidth) / 2;
}
