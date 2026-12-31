import { compareFractions, listBlocksFrom, readFractionSlot } from '@rbs/plugin-api';
import type { Fraction, Project } from '@rbs/plugin-api';
import { barLengthOf } from './measures';
import type { ScoreMeter } from './services';

/** The pickup of a stack: the typed length of its first `music.pickup` block, in whole notes. Undefined without one, or for 0. */
export function pickupOfStack(project: Project, top: string): Fraction | undefined {
  const pickup = listBlocksFrom(project, top).find(({ block }) => block.name === 'music.pickup');
  const length = readFractionSlot(pickup?.block.slots?.length);
  return length === undefined || length.top <= 0 ? undefined : length;
}

/** The pickup as the first bar of this meter can hold it: one as long as a bar, or longer, is no pickup. */
export function pickupIn(meter: ScoreMeter, pickup: Fraction | undefined): Fraction | undefined {
  const isUsable = pickup !== undefined && compareFractions(pickup, barLengthOf(meter)) < 0;
  return isUsable ? pickup : undefined;
}
