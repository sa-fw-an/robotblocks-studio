import type { BlockCtx, PlainObject } from '@rbs/plugin-api';
import { printedPitch } from './letter-name';
import { tuningForBlock } from './pitch-for-blocks';
import { readPitch } from './pitch-value';

/** A pitch value as print shows it, like C4 or F♯4, for logic's print and plus. Undefined when the value isn't a pitch. */
export function printedPitchText(ctx: BlockCtx, value: PlainObject): string | undefined {
  const pitch = readPitch(value);
  if (pitch === undefined || typeof pitch === 'number') return undefined;
  return printedPitch(pitch, tuningForBlock(ctx));
}
