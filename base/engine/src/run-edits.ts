import type { BlockId, Change, ProgramApi } from '@rbs/plugin-api';
import { BlockFailure } from './block-failure';
import type { EngineState } from './engine-state';

// The most edit steps one run may make, so a runaway program can't flood the project.
const RUN_EDIT_LIMIT = 5000;

function listRunningBlocks(state: EngineState): Set<BlockId> {
  const running = new Set<BlockId>();
  for (const thread of state.threads.values()) {
    running.add(thread.info.stack);
    for (const { block } of thread.activeBlocks) running.add(block);
  }
  return running;
}

// Removing a block, or unhooking it from where it hangs, takes it away from the thread running it.
function takesAway(change: Change, running: Set<BlockId>): boolean {
  if (change.kind === 'removeBlock') return running.has(change.id);
  if (change.kind === 'setLink') return change.before !== undefined && running.has(change.before);
  return false;
}

/** The project as a running block sees it: its edit steps are the run's, and they may not take away a running block. */
export function makeRunProgram(state: EngineState, program: ProgramApi): ProgramApi {
  return {
    read: () => program.read(),
    findSlotValues: (slotType) => program.findSlotValues(slotType),
    apply(step) {
      if (state.runEdits >= RUN_EDIT_LIMIT) throw new BlockFailure('tooManyEdits');
      const running = listRunningBlocks(state);
      if (step.changes.some((change) => takesAway(change, running))) {
        throw new BlockFailure('runningBlock');
      }
      state.runEdits += 1;
      program.apply({ ...step, source: 'run' });
    },
  };
}
