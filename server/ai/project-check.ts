import type { BlockSpecs } from './block-specs.ts';
import { labelOf } from './block-specs.ts';
import type { ProjectTree, TreeBlock } from './project-reader.ts';
import { allBlocks } from './project-reader.ts';

/** The blocks that make a note sound, and the rest, which makes a note silent on purpose. */
export const SOUND_BLOCKS: ReadonlySet<string> = new Set([
  'music.pitch',
  'music.pitch-number',
  'music.hertz',
  'music.step-pitch',
  'music.scale-degree',
  'music.nth-modal-pitch',
  'music.rest',
  'drums.play-drum',
  'drums.play-noise',
  'drums.play-effect',
]);

const ACTION = 'logic.action';
// The blocks that run an action by the name in their `name` slot. Any block's `action` slot names one too, like on every beat do.
const ACTION_CALLERS = new Set(['logic.do', 'logic.calc']);

// An action's name as the app matches it: the same with any capitals and spaces around it.
function nameKey(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim().toLowerCase() : undefined;
}

function plainSlot(block: TreeBlock, name: string): unknown {
  const slot = block.slots.find(([slotName]) => slotName === name)?.[1];
  return slot?.kind === 'plain' ? slot.value : undefined;
}

function calledName(block: TreeBlock): string | undefined {
  if (ACTION_CALLERS.has(block.name)) return nameKey(plainSlot(block, 'name'));
  return nameKey(plainSlot(block, 'action'));
}

function stackProblems(specs: BlockSpecs, tree: ProjectTree): string[] {
  const tops = tree.map((stack) => stack[0]).filter((top) => top !== undefined);
  const problems: string[] = [];
  if (!tops.some((top) => specs.get(top.name)?.trigger === 'play')) {
    problems.push('There is no start block, so nothing plays when you press Play.');
  }
  for (const top of tops) {
    if (specs.get(top.name)?.shape === 'start') continue;
    problems.push(
      `A stack starting with "${labelOf(specs, top.name)}" is not inside a start or action block, so it never runs.`,
    );
  }
  return problems;
}

function blockProblems(specs: BlockSpecs, block: TreeBlock): string[] {
  const problems: string[] = [];
  if (!specs.has(block.name)) problems.push(`"${block.name}" is not a block in this app.`);
  if (block.name === 'music.note') {
    const inside = allBlocks(block.mouths.flatMap(([, blocks]) => blocks));
    if (!inside.some((found) => SOUND_BLOCKS.has(found.name))) {
      problems.push('A note block has no pitch or drum inside it, so it is silent.');
    }
  }
  if (block.slots.some(([, slot]) => slot.kind === 'empty')) {
    problems.push(`The "${labelOf(specs, block.name)}" block has an empty slot.`);
  }
  return problems;
}

function actionProblems(blocks: readonly TreeBlock[]): string[] {
  const defined = new Set<string>();
  const called = new Set<string>();
  for (const block of blocks) {
    const name = block.name === ACTION ? nameKey(plainSlot(block, 'name')) : undefined;
    if (name !== undefined) defined.add(name);
    const call = calledName(block);
    if (call !== undefined) called.add(call);
  }
  const problems: string[] = [];
  for (const name of [...called].filter((name) => !defined.has(name)).sort()) {
    problems.push(`An action named "${name}" is used but never defined.`);
  }
  for (const name of [...defined].filter((name) => !called.has(name)).sort()) {
    problems.push(`The action "${name}" is defined but never used.`);
  }
  return problems;
}

/** The common mistakes in a project, as short sentences for a learner or a teacher: no start block,
 * loose stacks, unknown blocks, silent notes, empty slots, and actions used but not made, or made but not used. */
export function checkProject(specs: BlockSpecs, tree: ProjectTree): string[] {
  const blocks = tree.flatMap((stack) => allBlocks(stack));
  return [
    ...stackProblems(specs, tree),
    ...blocks.flatMap((block) => blockProblems(specs, block)),
    ...actionProblems(blocks),
  ];
}
