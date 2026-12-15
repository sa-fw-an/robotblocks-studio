import type { BlockId, Project } from '@rbs/plugin-api';
import { markStack } from '@rbs/program';
import type { EngineState } from './engine-state';
import type { Thread } from './thread';
import { endThread } from './threads';

type StackChecker = (top: BlockId, wanted: BlockId) => boolean;

// Each stack is walked once per check, however many threads and blocks are inside it.
function makeStackChecker(project: Project): StackChecker {
  const reachedByTop = new Map<BlockId, Set<BlockId>>();
  return (top, wanted) => {
    if (project.blocks[wanted] === undefined) return false;
    let reached = reachedByTop.get(top);
    if (reached === undefined) {
      reached = new Set<BlockId>();
      markStack(project, top, reached);
      reachedByTop.set(top, reached);
    }
    return reached.has(wanted);
  };
}

function isStillInProject(project: Project, thread: Thread, isInStack: StackChecker): boolean {
  if (project.blocks[thread.info.stack] === undefined) return false;
  return thread.activeBlocks.every(({ block, top }) => isInStack(top, block));
}

// A thread whose block was deleted or moved away ends quietly.
export function endThreadsOnRemovedBlocks(state: EngineState): void {
  const project = state.readProject();
  const isInStack = makeStackChecker(project);
  for (const thread of [...state.threads.values()]) {
    if (!isStillInProject(project, thread, isInStack)) endThread(state, thread);
  }
}
