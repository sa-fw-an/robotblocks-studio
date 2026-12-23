import { defineBlock, nameKey } from '@rbs/plugin-api';
import type { BlockCtx, BlockId, Project } from '@rbs/plugin-api';
import { BLOCK_SLOTS, idsPluggedInto, listBlocksFrom } from '../project-blocks';

function findActionNamed(ctx: BlockCtx, name: string): BlockId | undefined {
  const action = ctx.findStacks('logic.action').find(({ slots }) => {
    return typeof slots.name === 'string' && nameKey(slots.name) === nameKey(name);
  });
  return action?.id;
}

// The first block called this, like `forward`, `pen up` or `turtle.forward`, reading down each stack in turn.
// A block plugged into a slot only gives a value, so it is passed over.
function findBlockCalled(project: Project, name: string): BlockId | undefined {
  const blockName = nameKey(name).replaceAll(' ', '-');
  const ids = project.stacks.flatMap((stack) => listBlocksFrom(project, stack.top));
  const plugged = new Set(
    Object.values(project.blocks).flatMap(({ slots = {} }) =>
      Object.values(slots).flatMap(idsPluggedInto),
    ),
  );
  return ids.find((id) => {
    if (plugged.has(id)) return false;
    const fullName = project.blocks[id]?.name;
    return fullName === blockName || fullName?.endsWith(`.${blockName}`);
  });
}

function findBlock(ctx: BlockCtx, project: Project, idOrName: string): BlockId | undefined {
  if (project.blocks[idOrName] !== undefined) return idOrName;
  return findActionNamed(ctx, idOrName) ?? findBlockCalled(project, idOrName);
}

export default defineBlock({
  name: 'run-block',
  palette: 'program',
  shape: 'command',
  slots: BLOCK_SLOTS,
  // A start block starts its stack as a new thread; any other block runs, with the
  // blocks below it, inside this thread. A stop or return in there ends only that run.
  *run(ctx, { block }) {
    const project = ctx.program.read();
    const id = findBlock(ctx, project, block) ?? ctx.fail('noBlockNamed', { block });
    if (project.blocks[id]?.name === 'logic.start') {
      ctx.startThread(id);
      return;
    }
    yield* ctx.runStack(id);
  },
});
