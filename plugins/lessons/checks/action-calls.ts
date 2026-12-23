import { nameKey } from '@rbs/plugin-api';
import type { BlockId, Project } from '@rbs/plugin-api';
import { mouthChain, numberIn, slotText, stackTopsNamed } from './project-walk';

// A huge repeat count must not build a giant list, so the calls stop growing past this many.
const MOST_CALLS = 1000;

/** How many times a repeat block runs its mouth: a fraction rounds down, and less than 1 runs 0 times. */
export function repeatPasses(project: Project, repeatId: BlockId): number {
  const times = numberIn(project, project.blocks[repeatId]?.slots?.times);
  return times !== undefined && times >= 1 ? Math.floor(times) : 0;
}

// A repeat's calls come once per pass, so 4 passes of A B are A B A B A B A B.
function callsOfRepeat(project: Project, repeatId: BlockId, limit: number): string[] {
  const body = callsInChain(project, mouthChain(project, repeatId, 'do'), limit);
  const calls: string[] = [];
  const passes = repeatPasses(project, repeatId);
  for (let pass = 0; pass < passes && body.length > 0 && calls.length <= limit; pass++) {
    calls.push(...body);
  }
  return calls;
}

// Any other block's mouths are walked once, so an action called inside an instrument block still counts.
function callsOfBlock(project: Project, id: BlockId, limit: number): string[] {
  const block = project.blocks[id];
  if (block?.name === 'logic.do') return [nameKey(slotText(project, id, 'name') ?? '')];
  if (block?.name === 'logic.repeat') return callsOfRepeat(project, id, limit);
  return Object.keys(block?.inside ?? {}).flatMap((mouth) =>
    callsInChain(project, mouthChain(project, id, mouth), limit),
  );
}

// The calls of one chain, in the order they run.
function callsInChain(project: Project, chain: readonly BlockId[], limit: number): string[] {
  const calls: string[] = [];
  for (const id of chain) {
    if (calls.length > limit) return calls;
    calls.push(...callsOfBlock(project, id, limit));
  }
  return calls;
}

// The action names one Start stack calls, in the order they run, stopping once there are more than `limit`.
function actionCalls(project: Project, startId: BlockId, limit = MOST_CALLS): string[] {
  return callsInChain(project, mouthChain(project, startId, 'do'), limit);
}

/** The calls of each Start stack in the project, in stack order. */
export function callsOfEachStart(project: Project, limit = MOST_CALLS): string[][] {
  return stackTopsNamed(project, 'logic.start').map((startId) =>
    actionCalls(project, startId, limit),
  );
}

/** Every action name any Start stack calls. */
export function calledActionNames(project: Project): Set<string> {
  return new Set(callsOfEachStart(project).flat());
}
