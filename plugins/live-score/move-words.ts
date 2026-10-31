import type { TurtleMoved } from './read-messages';

const MOST_DECIMALS = 2;

/** A move's number as short text, like `100` or `33.33`; empty when the move has none. */
export function numberText(value: number | undefined): string {
  if (value === undefined) return '';
  return String(Math.round(value * 10 ** MOST_DECIMALS) / 10 ** MOST_DECIMALS);
}

/** What a move did, in words, like "forward 100" or "arc 90, radius 50". */
export function moveWords(move: TurtleMoved, words: (key: string) => string): string {
  return words(`moves.${move.kind}`)
    .replace('{amount}', numberText(move.amount))
    .replace('{angle}', numberText(move.angle))
    .replace('{radius}', numberText(move.radius))
    .replace('{heading}', numberText(move.heading))
    .replace('{x}', numberText(move.x))
    .replace('{y}', numberText(move.y));
}
