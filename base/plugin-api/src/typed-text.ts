import type { BlockDefinition } from './blocks';
import type { BlockId, Project } from './project';
import { pluggedBlockId } from './slot-ids';

type FindBlock = (fullName: string) => BlockDefinition | undefined;
type TypedText = { block: BlockId; slot: string; text: string };

// A plain text block holds its words in its one slot, like `value`.
function findPlainWords(
  project: Project,
  findBlock: FindBlock,
  block: BlockId,
): TypedText | undefined {
  const definition = findBlock(project.blocks[block]?.name ?? '');
  if (definition === undefined || !('plain' in definition)) return undefined;
  const [slot] =
    Object.entries(definition.slots ?? {}).find(([, { type }]) => type === 'text') ?? [];
  return slot === undefined ? undefined : findTypedText(project, findBlock, block, slot);
}

/** Where a slot's text is typed: in the slot itself, or in the plain text block plugged into it. Undefined when other blocks work it out. */
export function findTypedText(
  project: Project,
  findBlock: FindBlock,
  block: BlockId,
  slot: string,
): TypedText | undefined {
  const saved = project.blocks[block];
  if (saved === undefined) return undefined;
  const value = saved.slots?.[slot] ?? findBlock(saved.name)?.slots?.[slot]?.default;
  if (typeof value === 'string') return { block, slot, text: value };
  const plugged = pluggedBlockId(value);
  return plugged === undefined ? undefined : findPlainWords(project, findBlock, plugged);
}
