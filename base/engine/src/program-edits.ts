import type { BlockId, Project } from '@rbs/plugin-api';
import { markStack } from '@rbs/program';
import type { EngineState } from './engine-state';
import type { Thread } from './thread';
import { endThread } from './threads';

function isInStack(project: Project, top: BlockId, wanted: BlockId): boolean {
  if (project.blocks[wanted] === undefined) return false;
  const reached = new Set<BlockId>();
  markStack(project, top, reached);
  return reached.has(wanted);
}

function isStillInProject(project: Project, thread: Thread): boolean {
  const stack = thread.info.stack;
  if (!isInStack(project, stack, stack)) return false;
  return thread.activeBlocks.every(({ block, top }) => isInStack(project, top, block));
}

// A thread whose block was deleted or moved away ends quietly (06 §14).
export function endThreadsOnRemovedBlocks(state: EngineState): void {
  const project = state.readProject();
  for (const thread of [...state.threads.values()]) {
    if (!isStillInProject(project, thread)) endThread(state, thread);
  }
}
