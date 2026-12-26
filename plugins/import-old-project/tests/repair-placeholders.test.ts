import type { Project, ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { NUMBERS_ONLY_BLOCKS } from '../block-kinds';
import type { BlockRule } from '../block-rule';
import { BLOCK_RULES } from '../block-rules';
import type { Conversion } from '../conversion';
import { applyRule, placeholder } from '../convert-blocks';
import type { OldBlock } from '../old-block';
import { repairPlaceholders } from '../repair-placeholders';
import { SPECIAL_RULES } from '../special-blocks';

function repair(blocks: Record<string, ProjectBlock>): Record<string, ProjectBlock> {
  const project: Project = {
    ...{ format: 1, id: 'p1', title: 'Old', app: '', created: '', modified: '' },
    ...{ plugins: [], settings: {}, pluginData: {}, assets: [], stacks: [], blocks },
  };
  repairPlaceholders(project);
  return project.blocks;
}

test('an old placeholder becomes our block once the app has it, with its slots and the block below', () => {
  const blocks = repair({
    b1: { name: 'old-app.openpalette', slots: { arg1: 'rhythm' }, next: 'b2' },
  });

  expect(blocks.b1).toEqual({
    name: 'web-links.open-palette',
    slots: { palette: 'rhythm' },
    next: 'b2',
  });
});

// An old file with this block in a stack: a number in each slot, a print block in each mouth, and one below it.
function oldFileWith(name: string, rule: BlockRule): Conversion {
  const slots = [...(rule.slots ?? []).keys()].map((index) => index + 10);
  const mouths = [...(rule.mouths ?? []).keys()].map((index) => index + 20);
  const block = (id: number, oldName: string, connections: (number | null)[]): OldBlock => ({
    ...{ id, name: oldName, value: undefined, connections, x: 0, y: 0 },
    ...{ isCollapsed: false, isMuted: false, customChord: [] },
    ...{ startName: undefined, startPlace: undefined },
  });
  const blocks = [
    { ...block(1, name, [null, ...slots, ...mouths, null]), value: '7' },
    ...slots.map((id) => ({ ...block(id, 'number', [1]), value: id })),
    ...mouths.map((id) => block(id, 'vspace2', [1, null, null])),
  ];
  return {
    ...{ blocks: {}, stacks: [], unsupported: new Map(), unknownDrums: new Set() },
    ...{ converted: new Set(), specials: {}, start: undefined },
    files: { assets: [], idOf: new Map() },
    oldBlocks: new Map(blocks.map((each) => [each.id, each])),
  };
}

// A new import also swaps a drum name the kit lacks for the kick, and 10 is no drum name.
const REPAIRED_RULES = Object.entries(BLOCK_RULES).filter(
  ([name, rule]) =>
    !NUMBERS_ONLY_BLOCKS.has(name) &&
    !Object.hasOwn(SPECIAL_RULES, name) &&
    rule.isValue !== true &&
    !rule.name.startsWith('drums.'),
);

test('every repaired block is the block a new import makes', () => {
  for (const [name, rule] of REPAIRED_RULES) {
    const [old, fresh] = [oldFileWith(name, rule), oldFileWith(name, rule)];
    const block = old.oldBlocks.get(1);
    if (block === undefined) throw new Error('the old file has no block 1');
    placeholder(old, block, true);
    applyRule(fresh, block, rule);

    expect(repair(old.blocks).b1, name).toEqual(fresh.blocks.b1);
  }
});

test('an old value is repaired in a slot, and stays grey in a stack, where a value has no place', () => {
  const blocks = repair({
    b1: { name: 'logic.print', slots: { value: { block: 'b2' } }, next: 'b3' },
    b2: { name: 'old-app.namedbox', slots: { value: 'box' } },
    b3: { name: 'old-app.namedbox', slots: { value: 'box' } },
  });

  expect(blocks.b2).toEqual({ name: 'logic.get', slots: { name: 'box' } });
  expect(blocks.b3?.name).toBe('old-app.namedbox');
});

test.each<{ what: string; block: ProjectBlock }>([
  {
    what: 'a block the app still lacks',
    block: { name: 'old-app.displaygrid', slots: { arg1: 1 } },
  },
  {
    what: 'a block with a slot ours has no place for',
    block: { name: 'old-app.openpalette', slots: { arg9: 'x' } },
  },
  {
    what: 'a plus the importer kept for its accidental',
    block: { name: 'old-app.plus', slots: { arg1: 'sol', arg2: 'sharp' } },
  },
  {
    what: 'a block that reads numbers, with words in it',
    block: { name: 'old-app.minus', slots: { arg1: 'la' } },
  },
])('$what stays as it was', ({ block }) => {
  expect(repair({ b1: block }).b1).toEqual(block);
});
