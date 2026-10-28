import { readFraction } from '@rbs/plugin-api';
import type { Fraction, Project, ProjectBlock } from '@rbs/plugin-api';

// Mouths first, then the block below, so blocks are met in the order they run.
function blocksInRunOrder(project: Project, top: string): ProjectBlock[] {
  const found: ProjectBlock[] = [];
  const waiting = [top];
  while (waiting.length > 0) {
    const block = project.blocks[waiting.shift() ?? ''];
    if (block === undefined) continue;
    found.push(block);
    waiting.unshift(
      ...Object.values(block.inside ?? {}),
      ...(block.next === undefined ? [] : [block.next]),
    );
  }
  return found;
}

/** The pickup of a stack: the typed length of its first `music.pickup` block, in whole notes. Undefined without one, or for 0. */
export function pickupOfStack(project: Project, top: string): Fraction | undefined {
  const pickup = blocksInRunOrder(project, top).find((block) => block.name === 'music.pickup');
  const length = pickup?.slots?.length;
  const fraction = typeof length === 'string' ? readFraction(length) : undefined;
  return fraction === undefined || fraction.top <= 0 ? undefined : fraction;
}
