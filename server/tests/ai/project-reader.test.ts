import { expect, test } from 'vitest';
import { allBlocks, readProject } from '../../ai/project-reader.ts';
import { projectWith, startWithNote } from './test-blocks.ts';

test('a project is read as stacks of blocks, with each mouth and slot', () => {
  const tree = readProject(startWithNote('sol', 4));

  expect(tree).toEqual([
    [
      {
        name: 'logic.start',
        slots: [],
        mouths: [
          [
            'do',
            [
              {
                name: 'music.note',
                slots: [['value', { kind: 'plain', value: '1/4' }]],
                mouths: [
                  [
                    'do',
                    [
                      {
                        name: 'music.pitch',
                        slots: [['pitch', { kind: 'plain', value: { name: 'sol', octave: 4 } }]],
                        mouths: [],
                      },
                    ],
                  ],
                ],
              },
            ],
          ],
        ],
      },
    ],
  ]);
});

test('an empty slot, a file and a plugged block are told apart', () => {
  const tree = readProject(
    projectWith(['f'], {
      f: {
        name: 'turtle.forward',
        slots: { steps: { block: 'v' }, sound: { asset: 'a1' }, gap: null },
      },
      v: { name: 'logic.plus', slots: { first: 1 } },
    }),
  );

  const slots = tree?.[0]?.[0]?.slots;
  expect(slots?.[0]?.[1]).toMatchObject({ kind: 'block', block: { name: 'logic.plus' } });
  expect(slots?.[1]?.[1]).toEqual({ kind: 'file' });
  expect(slots?.[2]?.[1]).toEqual({ kind: 'empty' });
});

test('a loop in the links is read once and stops', () => {
  const tree = readProject(
    projectWith(['a'], {
      a: { name: 'turtle.forward', next: 'b' },
      b: { name: 'turtle.forward', next: 'a' },
    }),
  );

  expect(tree?.[0]).toHaveLength(2);
});

test('a body that is not a project, and stacks with missing blocks, give nothing to read', () => {
  expect(readProject('hello')).toBeUndefined();
  expect(readProject({ stacks: [{ top: 'gone' }], blocks: {} })).toEqual([]);
});

test('every block is listed, the outer ones first, with plugged blocks and mouths', () => {
  const tree = readProject(startWithNote('do', 4)) ?? [];

  expect(allBlocks(tree[0] ?? []).map((block) => block.name)).toEqual([
    'logic.start',
    'music.note',
    'music.pitch',
  ]);
});

// A stack of notes, each inside the one before it.
function nestedNotes(count: number) {
  const names = Array.from({ length: count }, (_item, index) => `n${index}`);
  const blocks = names.map((name, index) => [
    name,
    { name: 'music.note', inside: { do: names[index + 1] ?? null } },
  ]);
  return projectWith(['n0'], Object.fromEntries(blocks) as Record<string, never>);
}

test('a project with far more blocks, or far deeper, than any real one is refused', () => {
  const many = Object.fromEntries(
    Array.from({ length: 5001 }, (_item, index) => [`b${index}`, { name: 'music.rest' }]),
  );

  expect(readProject(nestedNotes(50))).toHaveLength(1);
  expect(readProject(nestedNotes(150))).toBeUndefined();
  expect(readProject(projectWith([], many))).toBeUndefined();
});
