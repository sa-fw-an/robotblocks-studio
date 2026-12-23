import { nameKey } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import { listPlugged } from './write-value';

/** One stack in the map: its top block, its name, and whether it is an action others call by name. */
export type MapNode = { top: BlockId; name: string; isAction: boolean };

/** A call from one stack to an action by name. `to` is undefined when no action has that name. */
export type MapCall = { from: BlockId; name: string; to: BlockId | undefined };

/** The stacks of the project, the calls between them, and the stacks with a call whose name is worked out while running. */
export type CodeMap = { nodes: MapNode[]; calls: MapCall[]; dynamicCallers: BlockId[] };

const ACTION = 'logic.action';
const CALLS = new Set(['logic.do', 'logic.calc']);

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
  const name = block?.slots?.name;
  const isAction = block?.name === ACTION;
  return { top, name: typeof name === 'string' ? name : '', isAction };
}

/** Which stacks call which actions, read from the do and calc blocks inside each stack. */
export function readCodeMap(project: Project): CodeMap {
  const nodes = project.stacks.map((stack) => nodeOf(project, stack.top));
  // A call finds its action whatever the capitals and extra spaces, as it does when the program runs.
  const actions = new Map(
    nodes.filter((node) => node.isAction).map((node) => [nameKey(node.name), node.top]),
  );
  const calls: MapCall[] = [];
  const dynamicCallers: BlockId[] = [];
  for (const node of nodes) {
    for (const block of listStackBlocks(project, node.top)) {
      if (!CALLS.has(block.name)) continue;
      const name = block.slots?.name;
      if (typeof name !== 'string') {
        dynamicCallers.push(node.top);
        continue;
      }
      calls.push({ from: node.top, name, to: actions.get(nameKey(name)) });
    }
  }
  return { nodes, calls, dynamicCallers };
}
