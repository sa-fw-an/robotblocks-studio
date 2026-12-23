// @vitest-environment happy-dom
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { drawOutline } from '@rbs/plugin-api';
import type { OutlinePlan } from '@rbs/plugin-api';
import { TOY_TEXT, makeToyProject } from './editor-test-base';
import { blockNameOf, findBlock, mountEditor } from './editor-mount';

afterEach(cleanup);

// One stack of each shape: start { step 10 (+ 1 2) }, if-else { stop }, forever, and a placeholder.
const everyShape = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'st' } },
    st: { name: 'toy.step', slots: { far: { block: 'pl' } }, next: 're' },
    pl: { name: 'toy.plus', slots: { left: 1, right: 2 } },
    re: { name: 'toy.repeat', slots: { times: 3 } },
    ie: { name: 'toy.if-else', slots: { test: { block: 'yn' } }, inside: { then: 'sp' } },
    yn: { name: 'toy.both', slots: { left: true, right: false } },
    sp: { name: 'toy.stop' },
    fe: { name: 'toy.forever' },
    gh: { name: 'gone.kit', slots: { size: 2 } },
  },
  [
    { top: 'go', x: 0, y: 0 },
    { top: 'ie', x: 300, y: 0 },
    { top: 'fe', x: 600, y: 0 },
    { top: 'gh', x: 600, y: 300 },
  ],
);

function workspace(): HTMLElement {
  return screen.getByRole('tree', { name: /^Blocks/ });
}

test('all six shapes draw as blocks with their labels and slot values', async () => {
  await mountEditor(everyShape);

  const names = within(workspace()).getAllByRole('treeitem').map(blockNameOf);

  expect(names).toEqual(
    expect.arrayContaining([
      'start',
      'step + 1 2',
      'repeat 3',
      'if and yes no',
      'stop',
      'forever',
      '+ 1 2',
      'and yes no',
    ]),
  );
});

test('every block is a page element with an SVG outline', async () => {
  await mountEditor(everyShape);

  for (const item of within(workspace()).getAllByRole('treeitem')) {
    expect(item.querySelector('svg path')?.getAttribute('d')).toMatch(/^M /);
  }
});

test('a plugged-in value sits one level deeper than the block that holds it', async () => {
  await mountEditor(everyShape);

  const step = findBlock('step + 1 2');
  const plus = findBlock('+ 1 2');

  expect(step.getAttribute('aria-level')).toBe('2');
  expect(plus.getAttribute('aria-level')).toBe('3');
});

test('slots down the right edge show their value, read as "slot: value"', async () => {
  await mountEditor(everyShape);

  expect(within(workspace()).getByRole('button', { name: 'times: 3' })).toBeTruthy();
  expect(within(workspace()).getByRole('button', { name: 'left: yes' })).toBeTruthy();
});

test('a block whose plugin is off draws grey, labelled with its name without the plugin', async () => {
  await mountEditor(everyShape);

  const placeholder = findBlock('kit');
  const path = placeholder.querySelector('path');

  expect(path?.style.fill).toBe('var(--ui-border)');
  expect(placeholder.className).toContain('is-placeholder');
});

test('block colours come only from the theme CSS variables', async () => {
  await mountEditor(everyShape);

  const repeat = findBlock('repeat 3');

  expect(repeat.querySelector('path')?.style.fill).toBe('var(--block-toy-moves-fill)');
});

test('a holder with two mouths shows a label row for each mouth', async () => {
  await mountEditor(everyShape);

  const ifElse = findBlock('if and yes no');

  const rows = [...ifElse.querySelectorAll('[data-words]')].map((row) =>
    row.getAttribute('data-words'),
  );
  expect(rows).toEqual(expect.arrayContaining(['if', 'then', 'else']));
});

test('slot names never cover the block label', async () => {
  await mountEditor(everyShape);
  const block = findBlock('and yes no');
  const width = parseFloat(block.style.width);
  const label = block.querySelector<HTMLElement>('.rbs-block-label');
  const names = [...block.querySelectorAll<HTMLElement>('.rbs-slot-name')];

  // Text is 8 px a letter in these tests.
  const labelEnd = parseFloat(label?.style.left ?? '0') + 8 * 'and'.length;
  for (const name of names) {
    const nameStart = width - parseFloat(name.style.right) - 8 * (name.dataset.words ?? '').length;
    expect(nameStart).toBeGreaterThanOrEqual(labelEnd);
  }
  expect(names).toHaveLength(2);
});

test('A pseudo-language with reversed word order lays out correctly', async () => {
  const repeat = { label: 'times many it do', slots: { times: 'times' } };
  await mountEditor(everyShape, { toy: { ...TOY_TEXT.toy, repeat } });

  const block = findBlock('times many it do 3');
  const label = block.querySelector(`[data-words="${repeat.label}"]`);
  const valueBox = within(block).getByRole('button', { name: /^times: 3/ });

  expect(label).not.toBeNull();
  // Text is 8 px a letter here, so the value box starts after the whole label, down the right edge.
  expect(parseFloat(valueBox.style.left)).toBeGreaterThanOrEqual(8 * repeat.label.length);
});

test('a long label ends one padding before the value box, so the slot never covers it', async () => {
  const repeat = { label: 'repeat this many times', slots: { times: 'times' } };
  await mountEditor(everyShape, { toy: { ...TOY_TEXT.toy, repeat } });

  const block = findBlock('repeat this many times 3');
  const label = block.querySelector<HTMLElement>('.rbs-block-label');
  const valueBox = within(block).getByRole('button', { name: /^times: 3/ });

  // Text is 8 px a letter here, and the padding is 8 px.
  const labelEnd = parseFloat(label?.style.left ?? '0') + 8 * repeat.label.length;
  expect(parseFloat(valueBox.style.left)).toBeGreaterThanOrEqual(labelEnd + 8);
});

test('an empty slot is drawn as a hole with no value, and is read as empty', async () => {
  const emptyRepeat = makeToyProject({ re: { name: 'toy.repeat', slots: { times: null } } }, [
    { top: 're', x: 0, y: 0 },
  ]);
  await mountEditor(emptyRepeat);

  const slot = within(findBlock('repeat empty')).getByRole('button', { name: 'times: empty' });

  expect(slot.classList).toContain('is-empty');
  expect(slot.textContent).toBe('');
  expect(slot.querySelector('path')?.style.fill).toBe('var(--ui-bg)');
});

const PLANS: OutlinePlan[] = [
  {
    shape: 'command',
    bodyWidth: 100,
    height: 32,
    sockets: [{ top: 0, kind: 'plain' }],
    mouths: [],
  },
  {
    shape: 'holder',
    bodyWidth: 100,
    height: 149,
    sockets: [],
    mouths: [
      { top: 32, bottom: 64 },
      { top: 96, bottom: 128 },
    ],
  },
  { shape: 'start', bodyWidth: 100, height: 100, sockets: [], mouths: [{ top: 41, bottom: 73 }] },
  { shape: 'end', bodyWidth: 100, height: 38, sockets: [], mouths: [] },
  { shape: 'value', bodyWidth: 80, height: 32, sockets: [{ top: 0, kind: 'round' }], mouths: [] },
  { shape: 'yes-no', bodyWidth: 80, height: 32, sockets: [], mouths: [] },
];

test.each(PLANS)('the $shape outline matches its snapshot', (plan) => {
  expect(drawOutline(plan)).toMatchSnapshot();
});

test('a Value with a mouth keeps its plug, and its mouth starts after the plug', () => {
  const plan: OutlinePlan = {
    shape: 'value',
    bodyWidth: 100,
    height: 85,
    sockets: [],
    mouths: [{ top: 32, bottom: 64 }],
  };

  expect(drawOutline(plan)).toMatchSnapshot();
});

// say (count { step 1 }), and beside it say (gone.count { step 2 }), a block whose plugin is off.
const countingProject = makeToyProject(
  {
    sa: { name: 'toy.say', slots: { words: { block: 'co' } } },
    co: { name: 'toy.count-inside', inside: { do: 'st' } },
    st: { name: 'toy.step', slots: { far: 1 } },
    sb: { name: 'toy.say', slots: { words: { block: 'gc' } } },
    gc: { name: 'gone.count', inside: { do: 'su' } },
    su: { name: 'toy.step', slots: { far: 2 } },
  },
  [
    { top: 'sa', x: 0, y: 0 },
    { top: 'sb', x: 400, y: 0 },
  ],
);

test('a Value in a slot draws the blocks in its mouth, whether or not its plugin is on', async () => {
  await mountEditor(countingProject);

  const names = within(workspace()).getAllByRole('treeitem').map(blockNameOf);

  expect(names).toEqual(expect.arrayContaining(['count', 'step 1', 'step 2']));
});
