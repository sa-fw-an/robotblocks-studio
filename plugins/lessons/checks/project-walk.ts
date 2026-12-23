import { exactFraction, isList, nameKey, pluggedBlockId, readFraction } from '@rbs/plugin-api';
import type { BlockId, Fraction, Project, ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';

/** Every block id in the project whose block has one of these names. */
export function blocksNamed(project: Project, names: readonly string[]): BlockId[] {
  return Object.keys(project.blocks).filter((id) => names.includes(project.blocks[id]?.name ?? ''));
}

/** The top blocks of the stacks whose top has this name, in stack order. */
export function stackTopsNamed(project: Project, name: string): BlockId[] {
  return project.stacks
    .map((stack) => stack.top)
    .filter((top) => project.blocks[top]?.name === name);
}

// A connected block sits below or inside another block, or is plugged into one: it is not the top of a stack.
// So a block lying loose on the workspace on its own never counts, as the lessons ask.
function isConnected(project: Project, id: BlockId): boolean {
  return !project.stacks.some((stack) => stack.top === id);
}

/** True when a block with one of these names is connected to another block. */
export function hasConnectedBlock(project: Project, names: readonly string[]): boolean {
  return blocksNamed(project, names).some((id) => isConnected(project, id));
}

// The ids of a chain: this block, then each block below it.
function chainFrom(project: Project, top: BlockId | undefined): BlockId[] {
  const chain: BlockId[] = [];
  for (let id = top; id !== undefined; id = project.blocks[id]?.next) chain.push(id);
  return chain;
}

/** The ids of the chain in this block's mouth. */
export function mouthChain(project: Project, id: BlockId, mouth: string): BlockId[] {
  return chainFrom(project, project.blocks[id]?.inside?.[mouth]);
}

function pluggedIds(block: ProjectBlock): BlockId[] {
  const values = Object.values(block.slots ?? {}).flatMap((value) =>
    isList(value) ? value : [value],
  );
  return values.flatMap((value) => pluggedBlockId(value) ?? []);
}

/** This block and every block below it, inside its mouths and plugged into its slots. */
export function treeFrom(project: Project, top: BlockId | undefined): BlockId[] {
  return chainFrom(project, top).flatMap((id) => {
    const block = project.blocks[id];
    if (block === undefined) return [];
    const mouths = Object.values(block.inside ?? {}).flatMap((inside) => treeFrom(project, inside));
    const plugged = pluggedIds(block).flatMap((pluggedId) => treeFrom(project, pluggedId));
    return [id, ...mouths, ...plugged];
  });
}

/** True when the tree from this block holds a block with one of these names. */
export function treeHasBlock(
  project: Project,
  top: BlockId | undefined,
  names: readonly string[],
): boolean {
  return treeFrom(project, top).some((id) => names.includes(project.blocks[id]?.name ?? ''));
}

/** A slot's text, or undefined when it holds something else. */
export function slotText(project: Project, id: BlockId, slot: string): string | undefined {
  const value = project.blocks[id]?.slots?.[slot];
  return typeof value === 'string' ? value : undefined;
}

// What the box this get block reads was last set to, by finding a set block with the same box name.
function boxValue(project: Project, getId: BlockId): ProjectSlotValue | undefined {
  const name = slotText(project, getId, 'name');
  const setId = blocksNamed(project, ['logic.set']).find(
    (id) => slotText(project, id, 'name') === name,
  );
  return setId === undefined ? undefined : project.blocks[setId]?.slots?.value;
}

function dividedNumber(project: Project, divide: ProjectBlock): number | undefined {
  const top = numberIn(project, divide.slots?.left);
  const bottom = numberIn(project, divide.slots?.right);
  if (top === undefined || bottom === undefined || bottom === 0) return undefined;
  return top / bottom;
}

function pluggedNumber(project: Project, id: BlockId): number | undefined {
  const block = project.blocks[id];
  if (block?.name === 'logic.number') return numberIn(project, block.slots?.value);
  if (block?.name === 'logic.get') return numberIn(project, boxValue(project, id));
  if (block?.name === 'logic.divide') return dividedNumber(project, block);
  return undefined;
}

/** The number a slot value stands for: typed, or worked out from a plugged number, divide or box. */
export function numberIn(
  project: Project,
  value: ProjectSlotValue | undefined,
): number | undefined {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const fraction = readFraction(value);
    return fraction === undefined ? undefined : fraction.top / fraction.bottom;
  }
  const pluggedId = pluggedBlockId(value);
  return pluggedId === undefined ? undefined : pluggedNumber(project, pluggedId);
}

/** A note value slot as a fraction, like 1/3 for `'1/3'`, or undefined when it isn't one. */
export function fractionIn(
  project: Project,
  value: ProjectSlotValue | undefined,
): Fraction | undefined {
  if (typeof value === 'string') return readFraction(value);
  const number = numberIn(project, value);
  return number === undefined ? undefined : exactFraction(number);
}

/** Each action in the project by its name key, since a call finds its action whatever the capitals and extra spaces. */
export function actionsByName(project: Project): Map<string, BlockId> {
  const actions = new Map<string, BlockId>();
  for (const id of blocksNamed(project, ['logic.action'])) {
    const name = slotText(project, id, 'name');
    if (name !== undefined && name !== '') actions.set(nameKey(name), id);
  }
  return actions;
}

/** The names of the actions whose blocks hold a block with one of these names. */
export function actionsHolding(project: Project, names: readonly string[]): Set<string> {
  const holding = new Set<string>();
  for (const [name, id] of actionsByName(project)) {
    if (treeHasBlock(project, project.blocks[id]?.inside?.do, names)) holding.add(name);
  }
  return holding;
}
