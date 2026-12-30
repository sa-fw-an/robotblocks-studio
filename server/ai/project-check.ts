import type { BlockSpecs } from './block-specs.ts';
import { labelOf } from './block-specs.ts';
import type { ProjectTree, TreeBlock } from './project-reader.ts';
import { allBlocks, blocksInside } from './project-reader.ts';
import { shortName } from './prompt-text.ts';

/** The blocks that make a note sound, and the rest, which makes a note silent on purpose. */
export const SOUND_BLOCKS: ReadonlySet<string> = new Set([
  'music.pitch',
  'music.pitch-number',
  'music.hertz',
  'music.step-pitch',
  'music.scale-degree',
  'music.nth-modal-pitch',
  'music.relative-pitch',
  'music.rest',
  'drums.play-drum',
  'drums.play-noise',
  'drums.play-effect',
]);

// More would only fill the prompt: the first ones are enough to start with.
const MOST_PROBLEMS = 20;
const ACTION = 'logic.action';
// The blocks that run an action by the name in their `name` slot. Any block's `action` slot names one too, like on every beat do.
const ACTION_CALLERS = new Set(['logic.do', 'logic.calc']);

// An action's name as the app matches it: capitals, and how many spaces, make no difference.
function nameKey(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function plainSlot(block: TreeBlock, name: string): unknown {
  const slot = block.slots.find(([slotName]) => slotName === name)?.[1];
  return slot?.kind === 'plain' ? slot.value : undefined;
}

// The name in an action's or a caller's `name` slot. The app reads one never filled in as `action`.
function actionName(block: TreeBlock): string | undefined {
  const isFilledIn = block.slots.some(([slotName]) => slotName === 'name');
  return isFilledIn ? nameKey(plainSlot(block, 'name')) : 'action';
}

function calledName(block: TreeBlock): string | undefined {
  if (ACTION_CALLERS.has(block.name)) return actionName(block);
  return nameKey(plainSlot(block, 'action'));
}

// A block's label, or a name the app doesn't know as it may stand in a prompt.
function shownLabel(specs: BlockSpecs, name: string): string {
  return shortName(labelOf(specs, name));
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
      `A stack starting with "${shownLabel(specs, top.name)}" is not inside a start or action block, so it never runs.`,
    );
  }
  return problems;
}

// An action may hold the sound, so a note that calls one is not said to be silent.
function mayBeSounding(block: TreeBlock): boolean {
  return SOUND_BLOCKS.has(block.name) || ACTION_CALLERS.has(block.name);
}

// Adds to `sounding` each block that holds a sound in its mouths, however deep, and says whether any
// block here has one at all. One walk for the whole project, not one for each note.
function findSounding(blocks: readonly TreeBlock[], sounding: Set<TreeBlock>): boolean {
  let hasSound = false;
  for (const block of blocks) {
    const { plugged, held } = blocksInside(block);
    const isPluggedSounding = findSounding(plugged, sounding);
    const isHeldSounding = findSounding(held, sounding);
    if (isHeldSounding) sounding.add(block);
    if (isPluggedSounding || isHeldSounding || mayBeSounding(block)) hasSound = true;
  }
  return hasSound;
}

function blockProblems(
  specs: BlockSpecs,
  block: TreeBlock,
  sounding: ReadonlySet<TreeBlock>,
): string[] {
  const problems: string[] = [];
  if (!specs.has(block.name)) {
    problems.push(
      `The plugin of the block "${shortName(block.name)}" is off or unknown, so the block does nothing.`,
    );
  }
  if (block.name === 'music.note' && !sounding.has(block)) {
    problems.push('A note block has no pitch or drum inside it, so it is silent.');
  }
  if (block.slots.some(([, slot]) => slot.kind === 'empty')) {
    problems.push(`The "${shownLabel(specs, block.name)}" block has an empty slot.`);
  }
  return problems;
}

function actionProblems(blocks: readonly TreeBlock[]): string[] {
  const defined = new Set<string>();
  const called = new Set<string>();
  for (const block of blocks) {
    const name = block.name === ACTION ? actionName(block) : undefined;
    if (name !== undefined) defined.add(name);
    const call = calledName(block);
    if (call !== undefined) called.add(call);
  }
  const problems: string[] = [];
  for (const name of [...called].filter((name) => !defined.has(name)).sort()) {
    problems.push(`An action named "${shortName(name)}" is used but never defined.`);
  }
  for (const name of [...defined].filter((name) => !called.has(name)).sort()) {
    problems.push(`The action "${shortName(name)}" is defined but never used.`);
  }
  return problems;
}

/** The common mistakes in a project, as short sentences for a learner or a teacher: no start block,
 * loose stacks, unknown blocks, silent notes, empty slots, and actions used but not made, or made but not used. At most 20. */
export function checkProject(specs: BlockSpecs, tree: ProjectTree): string[] {
  const blocks = tree.flatMap((stack) => allBlocks(stack));
  const sounding = new Set<TreeBlock>();
  for (const stack of tree) findSounding(stack, sounding);
  return [
    ...stackProblems(specs, tree),
    ...blocks.flatMap((block) => blockProblems(specs, block, sounding)),
    ...actionProblems(blocks),
  ].slice(0, MOST_PROBLEMS);
}
