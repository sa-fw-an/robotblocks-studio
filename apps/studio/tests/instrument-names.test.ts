import { expect, test } from 'vitest';
import type { PlainValue, ProjectBlock } from '@rbs/plugin-api';
import { startTestBase } from './test-base';

// A maker of an instrument for each name, and a set-instrument for each instrument picked.
async function startWith(maker: string, names: string[], picked: PlainValue[]) {
  const base = await startTestBase(['logic', 'music', 'tools', 'sound', 'timbre', 'sampler']);
  const blocks: [string, ProjectBlock][] = [
    ...names.map((name, index): [string, ProjectBlock] => [
      `m${index}`,
      { name: maker, slots: { name } },
    ]),
    ...picked.map((instrument, index): [string, ProjectBlock] => [
      `s${index}`,
      { name: 'music.set-instrument', slots: { instrument } },
    ]),
  ];
  base.program.apply({
    label: '',
    source: 'user',
    focus: [],
    changes: blocks.flatMap(([id, block], index) => [
      { kind: 'addBlock', id, block },
      { kind: 'addStack', index, stack: { top: id, x: 0, y: index * 100 } },
    ]),
  });
  const rename = (id: string, name: string) => {
    const before = base.program.read().blocks[id]?.slots?.name;
    base.program.apply({
      label: '',
      source: 'user',
      focus: [id],
      changes: [{ kind: 'setSlot', id, slot: 'name', before, after: name }],
    });
  };
  const read = (id: string, slot: string) => base.program.read().blocks[id]?.slots?.[slot];
  return { base, rename, read };
}

test.each([
  ['timbre.timbre', 'timbre'],
  ['sampler.sample-instrument', 'sampler'],
])(
  'a %s typed a new name takes the blocks that play it along, and one undo takes back both',
  async (maker, plugin) => {
    const { base, rename, read } = await startWith(
      maker,
      ['bell'],
      [`${plugin}.bell`, 'sound.piano'],
    );
    const before = base.program.read();

    rename('m0', 'My Glass');

    expect(read('s0', 'instrument')).toBe(`${plugin}.my-glass`);
    expect(read('s1', 'instrument')).toBe('sound.piano');
    base.program.undo();
    expect(base.program.read()).toEqual(before);
  },
);

test('a timbre typed the name of another gets the first free one, so each keeps its own sound', async () => {
  const { rename, read } = await startWith(
    'timbre.timbre',
    ['bell', 'glass'],
    ['timbre.bell', 'timbre.glass'],
  );

  rename('m0', 'Glass');

  expect(read('m0', 'name')).toBe('Glass1');
  expect(read('s0', 'instrument')).toBe('timbre.glass1');
  expect(read('s1', 'instrument')).toBe('timbre.glass');
});

test('while another timbre still has the old name, what plays it stays', async () => {
  const { rename, read } = await startWith('timbre.timbre', ['bell', 'bell'], ['timbre.bell']);

  rename('m0', 'glass');

  expect(read('s0', 'instrument')).toBe('timbre.bell');
});

test('a timbre whose name is emptied, then typed again, keeps the blocks that play it', async () => {
  const { rename, read } = await startWith('timbre.timbre', ['bell'], ['timbre.bell']);

  rename('m0', '');
  rename('m0', 'glass');

  expect(read('s0', 'instrument')).toBe('timbre.glass');
});
