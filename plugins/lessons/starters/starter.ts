import type { BlockId, ProjectBlock, Stack } from '@rbs/plugin-api';

/** The blocks a lesson starts from: its stacks and every block in them, as a project keeps them. */
export type Starter = { stacks: Stack[]; blocks: Record<BlockId, ProjectBlock> };
