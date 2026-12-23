import { fractionToNumber, isFraction, readFraction } from '@rbs/plugin-api';
import type { BlockCtx, Value } from '@rbs/plugin-api';
import type { Turtle } from './memory';
import { setHeading, setPenColor, setXY } from './turtle-setting';
import { findTurtle } from './turtles';

/** The turtle keys that hold a number, so `change-value` can add to them. The colour's number is its hue. */
export const NUMBER_KEYS = ['x', 'y', 'heading', 'color', 'shade', 'grey', 'pen-size'] as const;

/** The turtle keys `get-value` and `set-value` both know: where the turtle is and how its pen draws. */
export const DRAWING_KEYS = [...NUMBER_KEYS, 'font'] as const;

/** The turtle keys only `get-value` knows: what the thread has played, read from music. */
export const MUSIC_KEYS = ['notes-played', 'note-value', 'pitch-number'] as const;

type DrawingKey = (typeof DRAWING_KEYS)[number];
export type MusicKey = (typeof MUSIC_KEYS)[number];
type NumberKey = (typeof NUMBER_KEYS)[number];

const PERCENT_MAX = 100;

export function isNumberKey(key: string): key is NumberKey {
  return NUMBER_KEYS.some((known) => known === key);
}

export function isDrawingKey(key: string): key is DrawingKey {
  return DRAWING_KEYS.some((known) => known === key);
}

export function isMusicKey(key: string): key is MusicKey {
  return MUSIC_KEYS.some((known) => known === key);
}

/** What the turtle has now under this key, as the matching value block gives it. */
export function readDrawingKey(turtle: Turtle, key: DrawingKey): Value {
  const values: Record<DrawingKey, Value> = {
    x: turtle.x,
    y: turtle.y,
    heading: turtle.heading,
    color: turtle.hue,
    shade: turtle.shade,
    grey: turtle.grey,
    'pen-size': turtle.penSize,
    font: turtle.font,
  };
  return values[key];
}

/** The value as a number, like a number slot reads it: a number, a fraction, or text such as "1/2". */
export function numberIn(ctx: BlockCtx, value: Value): number {
  if (typeof value === 'number') return value;
  if (isFraction(value)) return fractionToNumber(value);
  const read = typeof value === 'string' ? readFraction(value) : undefined;
  return read === undefined ? ctx.fail('needsNumber', { value }) : fractionToNumber(read);
}

/** The value as a font name, which can't be empty, like the `set-font` slot. */
export function fontIn(ctx: BlockCtx, value: Value): string {
  if (value === '') return ctx.fail('empty');
  if (typeof value === 'string') return value;
  return ctx.fail('needsText', { value });
}

// Shade and grey go from 0 to 100 and a pen size can't be less than 0, like the slots of their set blocks.
function clampPercent(number: number): number {
  return Math.min(Math.max(number, 0), PERCENT_MAX);
}

/** Sets a number key, as the matching set block does with this number in its slot. */
export function setNumberKey(ctx: BlockCtx, key: NumberKey, number: number): void {
  const turtle = findTurtle(ctx);
  if (key === 'x') setXY(ctx, number, turtle.y);
  if (key === 'y') setXY(ctx, turtle.x, number);
  if (key === 'heading') setHeading(ctx, number);
  if (key === 'color') setPenColor(ctx, number);
  if (key === 'shade') turtle.shade = clampPercent(number);
  if (key === 'grey') turtle.grey = clampPercent(number);
  if (key === 'pen-size') turtle.penSize = Math.max(number, 0);
}
