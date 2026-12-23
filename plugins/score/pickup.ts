import { listBlocksFrom, readFraction } from '@rbs/plugin-api';
import type { Fraction, Project } from '@rbs/plugin-api';

/** The pickup of a stack: the typed length of its first `music.pickup` block, in whole notes. Undefined without one, or for 0. */
export function pickupOfStack(project: Project, top: string): Fraction | undefined {
  const pickup = listBlocksFrom(project, top).find(({ block }) => block.name === 'music.pickup');
  const length = pickup?.block.slots?.length;
  const fraction = typeof length === 'string' ? readFraction(length) : undefined;
  return fraction === undefined || fraction.top <= 0 ? undefined : fraction;
}
