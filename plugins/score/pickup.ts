import {
  compareFractions,
  fractionFromNumber,
  listBlocksFrom,
  readFraction,
} from '@rbs/plugin-api';
import type { Fraction, Project, ProjectSlotValue } from '@rbs/plugin-api';
import { barLengthOf } from './measures';
import type { ScoreMeter } from './services';

// A whole length is saved as a number, any other as text like `1/4`. A plugged block needs a run, so it reads as none.
function readLength(slot: ProjectSlotValue | undefined): Fraction | undefined {
  if (typeof slot === 'number' && Number.isFinite(slot)) return fractionFromNumber(slot);
  return typeof slot === 'string' ? readFraction(slot) : undefined;
}

/** The pickup of a stack: the typed length of its first `music.pickup` block, in whole notes. Undefined without one, or for 0. */
export function pickupOfStack(project: Project, top: string): Fraction | undefined {
  const pickup = listBlocksFrom(project, top).find(({ block }) => block.name === 'music.pickup');
  const length = readLength(pickup?.block.slots?.length);
  return length === undefined || length.top <= 0 ? undefined : length;
}

/** The pickup as the first bar of this meter can hold it: one as long as a bar, or longer, is no pickup. */
export function pickupIn(meter: ScoreMeter, pickup: Fraction | undefined): Fraction | undefined {
  const isUsable = pickup !== undefined && compareFractions(pickup, barLengthOf(meter)) < 0;
  return isUsable ? pickup : undefined;
}
