import { describe, expect, test } from 'vitest';
import type { Change } from '@rbs/plugin-api';
import { makeSmallProgram } from './test-setup';

// Each step breaks one rule of 05 §3.5 or one change's `before`.
const BROKEN_STEPS: [string, Change[]][] = [
  [
    'a link to a block that does not exist',
    [{ kind: 'setLink', parent: 'b3', place: { kind: 'next' }, after: 'b99' }],
  ],
  [
    'a block with two parents',
    [{ kind: 'setLink', parent: 'b3', place: { kind: 'next' }, after: 'b2' }],
  ],
  [
    'a loop',
    [
      { kind: 'setLink', parent: 'b1', place: { kind: 'mouth', mouth: 'do' }, before: 'b2' },
      { kind: 'setLink', parent: 'b3', place: { kind: 'next' }, after: 'b2' },
    ],
  ],
  [
    'a loose block that is not a stack top',
    [{ kind: 'addBlock', id: 'b9', block: { name: 'logic.print', slots: { words: 'x' } } }],
  ],
  [
    'a Start block that is not a stack top',
    [
      { kind: 'addBlock', id: 'b9', block: { name: 'logic.start' } },
      { kind: 'setLink', parent: 'b3', place: { kind: 'next' }, after: 'b9' },
    ],
  ],
  [
    'a block below an End block',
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
    [
      { kind: 'addBlock', id: 'b9', block: { name: 'logic.random', slots: { from: 1, to: 2 } } },
      { kind: 'setLink', parent: 'b3', place: { kind: 'next' }, after: 'b9' },
    ],
  ],
  [
    'a Command block plugged into a slot',
    [
      { kind: 'setLink', parent: 'b2', place: { kind: 'mouth', mouth: 'do' }, before: 'b3' },
      { kind: 'setSlot', id: 'b2', slot: 'times', before: 4, after: { block: 'b3' } },
    ],
  ],
  [
    'a mouth the block does not have',
    [
      { kind: 'setLink', parent: 'b2', place: { kind: 'mouth', mouth: 'do' }, before: 'b3' },
      { kind: 'setLink', parent: 'b2', place: { kind: 'mouth', mouth: 'else' }, after: 'b3' },
    ],
  ],
  [
    'a slot the block does not have',
    [{ kind: 'setSlot', id: 'b2', slot: 'count', before: 4, after: 5 }],
  ],
  [
    'a slot change whose old value is wrong',
    [{ kind: 'setSlot', id: 'b2', slot: 'times', before: 7, after: 5 }],
  ],
  ['an id that is already used', [{ kind: 'addBlock', id: 'b3', block: { name: 'logic.print' } }]],
  [
    'a removed block whose saved data is wrong',
    [{ kind: 'removeBlock', id: 'b3', block: { name: 'logic.print', slots: { words: 'other' } } }],
  ],
];

describe('every rule in 3.5 is enforced; a refused step changes nothing', () => {
  test.each(BROKEN_STEPS)('refuses %s', (_name, changes) => {
    const { program, sent } = makeSmallProgram();
    const before = structuredClone(program.read());

    expect(() => {
      program.apply({ label: 'Broken', source: 'user', changes, focus: [] });
    }).toThrow();
    expect(program.read()).toEqual(before);
    expect(sent).toEqual([]);
    expect(program.canUndo()).toBe(false);
  });
});
