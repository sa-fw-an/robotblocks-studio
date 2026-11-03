import type { BlockDefinition, BlockId, Project } from '@rbs/plugin-api';
import { pluginOfName } from '../full-name';

/** The full name of the tool a stack's tool block opens, like `phrase-maker.grid`, or undefined for any other stack (04 §11.4). */
export function findToolOfStack(
  project: Project,
  findBlock: (fullName: string) => BlockDefinition | undefined,
  top: BlockId,
): string | undefined {
  const block = project.blocks[top];
  const definition = block === undefined ? undefined : findBlock(block.name);
  if (definition?.shape !== 'start' || definition.trigger !== 'tool') return undefined;
  if (definition.tool === undefined || block === undefined) return undefined;
  // A tool block opens one of its own plugin's tools.
  return `${pluginOfName(block.name)}.${definition.tool}`;
}
