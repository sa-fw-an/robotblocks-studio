import { isList, listChain, mouthsOf, nameKey, pluggedBlockId, START_MOUTH } from '@rbs/plugin-api';
import type {
  BlockDefinition,
  BlockId,
  BlocksApi,
  Project,
  ProjectBlock,
  ProjectSlotValue,
} from '@rbs/plugin-api';

export const START_BLOCK = 'logic.start';
export const ACTION_BLOCK = 'logic.action';
export const DO_BLOCK = 'logic.do';
export const REPEAT_BLOCK = 'logic.repeat';
// What logic calls an action, and how often it repeats, until somebody types something else.
const DEFAULT_ACTION_NAME = 'action';
const DEFAULT_TIMES = 4;

/** The definition of each block of the plugins that are on, by its full name. */
export type Definitions = ReadonlyMap<string, Readonly<BlockDefinition>>;

/** A mouth of a block: where a row of blocks hangs. */
export type Mouth = { block: BlockId; mouth: string };

export function readDefinitions(blocks: BlocksApi): Definitions {
  return new Map(blocks.list().map(({ name, definition }) => [name, definition]));
}

/** The blocks in a mouth, top to bottom, without the ones inside them. */
export function listMouth(project: Project, { block, mouth }: Mouth): BlockId[] {
  return listChain(project, project.blocks[block]?.inside?.[mouth]);
}

/** The Starts that Play starts, in stack order: each is one row. */
export function listStarts(project: Project): BlockId[] {
  return project.stacks
    .filter(({ top }) => project.blocks[top]?.name === START_BLOCK)
    .map(({ top }) => top);
}

export function startMouth(start: BlockId): Mouth {
  return { block: start, mouth: START_MOUTH };
}

/** A block's only mouth, when it is a holder with one mouth and blocks in it. */
export function onlyMouth(
  project: Project,
  definitions: Definitions,
  id: BlockId,
): Mouth | undefined {
  const block = project.blocks[id];
  const definition = definitions.get(block?.name ?? '');
  if (definition?.shape !== 'holder') return undefined;
  const [mouth, ...others] = mouthsOf(definition);
  if (mouth === undefined || others.length > 0) return undefined;
  return block?.inside?.[mouth] === undefined ? undefined : { block: id, mouth };
}

/** The action a `do` block names; undefined for another block, or when the name is worked out as the program plays. */
export function calledAction(block: ProjectBlock | undefined): string | undefined {
  if (block?.name !== DO_BLOCK) return undefined;
  const name = block.slots?.name ?? DEFAULT_ACTION_NAME;
  return typeof name === 'string' ? name : undefined;
}

/** How many times a `repeat` plays, when the number is typed in it: whole passes only, as it counts them. */
export function typedTimes(block: ProjectBlock): number | undefined {
  const times = block.slots?.times ?? DEFAULT_TIMES;
  return typeof times === 'number' ? Math.max(0, Math.floor(times)) : undefined;
}

/** The project's actions with a name, in stack order. */
export function listActions(project: Project): { top: BlockId; name: string }[] {
  return project.stacks.flatMap(({ top }) => {
    const block = project.blocks[top];
    if (block?.name !== ACTION_BLOCK) return [];
    const name = block.slots?.name ?? DEFAULT_ACTION_NAME;
    return typeof name === 'string' && nameKey(name) !== '' ? [{ top, name }] : [];
  });
}

export function findAction(project: Project, name: string): BlockId | undefined {
  return listActions(project).find((action) => nameKey(action.name) === nameKey(name))?.top;
}

function pluggedInto(value: ProjectSlotValue): BlockId[] {
  return (isList(value) ? value : [value]).flatMap((item) => pluggedBlockId(item) ?? []);
}

/** These blocks with everything plugged into and inside them, but not the blocks below them. */
export function listWhole(project: Project, ids: readonly BlockId[]): BlockId[] {
  return ids.flatMap((id) => {
    const block = project.blocks[id];
    const plugged = Object.values(block?.slots ?? {}).flatMap(pluggedInto);
    const inside = Object.values(block?.inside ?? {}).flatMap((first) => listChain(project, first));
    return [id, ...listWhole(project, [...plugged, ...inside])];
  });
}
