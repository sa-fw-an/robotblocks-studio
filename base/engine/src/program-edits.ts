import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import type { EngineState } from './engine-state';
import { isList, isPluggedBlock } from './slot-value';
import type { Thread } from './thread';
import { endThread } from './threads';

function pluggedBlocksOf(block: ProjectBlock): BlockId[] {
  const found: BlockId[] = [];
  for (const saved of Object.values(block.slots ?? {})) {
    const items = isList(saved) ? saved : [saved];
    for (const item of items) if (isPluggedBlock(item)) found.push(item.block);
  }
  return found;
}

function isInStack(project: Project, top: BlockId, wanted: BlockId): boolean {
  const toVisit = [top];
  for (let id = toVisit.pop(); id !== undefined; id = toVisit.pop()) {
    const block = project.blocks[id];
    if (block === undefined) continue;
    if (id === wanted) return true;
    if (block.next !== undefined) toVisit.push(block.next);
    toVisit.push(...Object.values(block.inside ?? {}), ...pluggedBlocksOf(block));
  }
  return false;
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
