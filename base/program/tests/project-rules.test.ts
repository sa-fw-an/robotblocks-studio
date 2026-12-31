import { describe, expect, test } from 'vitest';
import type { Change } from '@rbs/plugin-api';
import { makeSmallProgram } from './test-setup';

// Each step breaks one project rule or one change's `before`, and the words of its refusal.
const BROKEN_STEPS: [string, string, Change[]][] = [
  [
    'a link to a block that does not exist',
    'links to missing block b99',
    [{ kind: 'setLink', parent: 'b3', place: { kind: 'next' }, after: 'b99' }],
  ],
  [
    'a block with two parents',
    'Block b2 has two parents',
    [{ kind: 'setLink', parent: 'b3', place: { kind: 'next' }, after: 'b2' }],
  ],
  [
    'a loop',
    'Block b2 is not in any stack, or is in a loop',
    [
      { kind: 'setLink', parent: 'b1', place: { kind: 'mouth', mouth: 'do' }, before: 'b2' },
      { kind: 'setLink', parent: 'b3', place: { kind: 'next' }, after: 'b2' },
    ],
  ],
  [
    'a loose block that is not a stack top',
    'Block b9 is not in any stack',
    [{ kind: 'addBlock', id: 'b9', block: { name: 'logic.print', slots: { words: 'x' } } }],
  ],
  [
    'a Start block that is not a stack top',
    'startNotAtTop',
    [
      { kind: 'addBlock', id: 'b9', block: { name: 'logic.start' } },
      { kind: 'setLink', parent: 'b3', place: { kind: 'next' }, after: 'b9' },
    ],
  ],
  [
    'a block below an End block',
    'startOrEndWithNext',
    [
      { kind: 'addBlock', id: 'b9', block: { name: 'logic.stop', next: 'b3' } },
      {
        kind: 'setLink',
        parent: 'b2',
        place: { kind: 'mouth', mouth: 'do' },
        before: 'b3',
        after: 'b9',
      },
    ],
  ],
  [
    'a Value block below a block',
    'Block b9 breaks a rule: wrongPlace',
    [
      { kind: 'addBlock', id: 'b9', block: { name: 'logic.random', slots: { from: 1, to: 2 } } },
      { kind: 'setLink', parent: 'b3', place: { kind: 'next' }, after: 'b9' },
    ],
  ],
  [
    'a Command block plugged into a slot',
    'Block b3 breaks a rule: wrongPlace',
    [
      { kind: 'setLink', parent: 'b2', place: { kind: 'mouth', mouth: 'do' }, before: 'b3' },
      { kind: 'setSlot', id: 'b2', slot: 'times', before: 4, after: { block: 'b3' } },
    ],
  ],
  [
    'a mouth the block does not have',
    'no mouth called else',
    [
      { kind: 'setLink', parent: 'b2', place: { kind: 'mouth', mouth: 'do' }, before: 'b3' },
      { kind: 'setLink', parent: 'b2', place: { kind: 'mouth', mouth: 'else' }, after: 'b3' },
    ],
  ],
  [
    'a slot the block does not have',
    'no slot called count',
    [{ kind: 'setSlot', id: 'b2', slot: 'count', before: 4, after: 5 }],
  ],
  [
    'a slot change whose old value is wrong',
    "Slot times doesn't match",
    [{ kind: 'setSlot', id: 'b2', slot: 'times', before: 7, after: 5 }],
  ],
  [
    'an id that is already used',
    'Block b3 already exists',
    [{ kind: 'addBlock', id: 'b3', block: { name: 'logic.print' } }],
  ],
  [
    'a removed block whose saved data is wrong',
    "Block b3 doesn't match",
    [{ kind: 'removeBlock', id: 'b3', block: { name: 'logic.print', slots: { words: 'other' } } }],
  ],
  [
    'a link change whose old child is wrong',
    "The link on b3 doesn't match",
    [{ kind: 'setLink', parent: 'b3', place: { kind: 'next' }, before: 'b2' }],
  ],
  [
    'a stack at a place past the end of the list',
    'There is no stack place 2',
    [
      { kind: 'addBlock', id: 'b9', block: { name: 'logic.print' } },
      { kind: 'addStack', index: 2, stack: { top: 'b9', x: 0, y: 0 } },
    ],
  ],
  [
    'a second stack with the same top',
    'Block b1 is the top of two stacks',
    [{ kind: 'addStack', index: 1, stack: { top: 'b1', x: 0, y: 0 } }],
  ],
  [
    'a removed stack whose saved place is wrong',
    "Stack 0 doesn't match",
    [{ kind: 'removeStack', index: 0, stack: { top: 'b1', x: 0, y: 0 } }],
  ],
  [
    'a moved stack whose old place is wrong',
    "Stack b1 doesn't match",
    [{ kind: 'moveStack', top: 'b1', before: { x: 0, y: 0 }, after: { x: 5, y: 5 } }],
  ],
  [
    'plugin data whose old value is wrong',
    "Plugin data of logic doesn't match",
    [{ kind: 'setPluginData', plugin: 'logic', before: ['old'], after: ['new'] }],
  ],
];

describe('every project rule is enforced; a refused step changes nothing', () => {
  test.each(BROKEN_STEPS)('refuses %s', (_name, words, changes) => {
    const { program, sent } = makeSmallProgram();
    const before = structuredClone(program.read());

    expect(() => {
      program.apply({ label: 'Broken', source: 'user', changes, focus: [] });
    }).toThrow(words);
    expect(program.read()).toEqual(before);
    expect(sent).toEqual([]);
    expect(program.canUndo()).toBe(false);
  });
});
