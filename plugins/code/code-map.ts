import { nameKey } from '@rbs/plugin-api';
import type {
  BlockId,
  BlocksApi,
  Project,
  ProjectBlock,
  ProjectSlotValue,
  SlotDefinition,
} from '@rbs/plugin-api';
import { listPlugged } from './write-value';

/** One stack in the map: its top block, its name, and whether it is an action others call by name. */
export type MapNode = { top: BlockId; name: string; isAction: boolean };

/** A call from one stack to an action by name. `to` is undefined when no action has that name. */
export type MapCall = { from: BlockId; name: string; to: BlockId | undefined };

/** The stacks of the project, the calls between them, and the stacks with a call whose name is worked out while running. */
export type CodeMap = { nodes: MapNode[]; calls: MapCall[]; dynamicCallers: BlockId[] };

const ACTION = 'logic.action';
// What the name slot of an action holds until someone types in it.
const UNNAMED = 'action';

// The slots that name an action, by the full name of each block that has one, like `music.on-every-beat`.
type ActionSlots = ReadonlyMap<string, [string, SlotDefinition][]>;

function namesAnAction({ type, options }: SlotDefinition): boolean {
  return type === 'name' && options !== undefined && 'kind' in options && options.kind === ACTION;
}

function findActionSlots(blocks: ReturnType<BlocksApi['list']>): ActionSlots {
  return new Map(
    // An action's own name slot says what it is called, not what it calls.
    blocks
      .filter(({ name }) => name !== ACTION)
      .map(({ name, definition }) => [
        name,
        Object.entries(definition.slots ?? {}).filter(([, slot]) => namesAnAction(slot)),
      ]),
  );
}

function calledNames(block: ProjectBlock, actionSlots: ActionSlots): ProjectSlotValue[] {
  const slots = actionSlots.get(block.name) ?? [];
  return slots.map(([name, slot]) => block.slots?.[name] ?? slot.default);
}

// Every block of a stack, from its top: the chain below it, every chain inside, and the blocks plugged into slots.
function listStackBlocks(project: Project, top: BlockId): ProjectBlock[] {
  const found: ProjectBlock[] = [];
  const waiting: BlockId[] = [top];
  for (let id = waiting.pop(); id !== undefined; id = waiting.pop()) {
    const block = project.blocks[id];
    if (block === undefined) continue;
    found.push(block);
    if (block.next !== undefined) waiting.push(block.next);
    waiting.push(...Object.values(block.inside ?? {}), ...listPlugged(block));
  }
  return found;
}

function nodeOf(project: Project, top: BlockId): MapNode {
  const block = project.blocks[top];
  const isAction = block?.name === ACTION;
  const name = block?.slots?.name ?? (isAction ? UNNAMED : '');
  return { top, name: typeof name === 'string' ? name : '', isAction };
}

/** Which stacks call which actions, read from every slot in each stack that names an action, by the blocks' definitions. */
export function readCodeMap(project: Project, blocks: ReturnType<BlocksApi['list']>): CodeMap {
  const actionSlots = findActionSlots(blocks);
  const nodes = project.stacks.map((stack) => nodeOf(project, stack.top));
  // A call finds its action whatever the capitals and extra spaces, as it does when the program runs.
  const actions = new Map(
    nodes.filter((node) => node.isAction).map((node) => [nameKey(node.name), node.top]),
  );
  const calls: MapCall[] = [];
  const dynamicCallers: BlockId[] = [];
  for (const { top } of nodes) {
    const names = listStackBlocks(project, top).flatMap((block) => calledNames(block, actionSlots));
    for (const name of names) {
      if (typeof name === 'string') calls.push({ from: top, name, to: actions.get(nameKey(name)) });
      else dynamicCallers.push(top);
    }
  }
  return { nodes, calls, dynamicCallers };
}
