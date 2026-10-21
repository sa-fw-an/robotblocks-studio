// @vitest-environment happy-dom
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { drawOutline } from '../src/editor/outline';
import type { OutlinePlan } from '../src/editor/outline';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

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
  return screen.getByRole('tree', { name: 'Workspace' });
}

test('all six shapes draw as blocks with their labels and slot values', async () => {
  await mountEditor(everyShape);

  const names = within(workspace())
    .getAllByRole('treeitem')
    .map((item) => item.getAttribute('aria-label'));

  expect(names).toEqual(
    expect.arrayContaining([
      'start',
      'step',
      'repeat 3',
      'if',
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

  const step = within(workspace()).getByRole('treeitem', { name: 'step' });
  const plus = within(workspace()).getByRole('treeitem', { name: '+ 1 2' });

  expect(step.getAttribute('aria-level')).toBe('2');
  expect(plus.getAttribute('aria-level')).toBe('3');
});

test('slots down the right edge show their value, read as "slot: value"', async () => {
  await mountEditor(everyShape);

  expect(within(workspace()).getByRole('button', { name: 'times: 3' })).toBeTruthy();
  expect(within(workspace()).getByRole('button', { name: 'left: yes' })).toBeTruthy();
});

test('a block whose plugin is off draws grey, labelled with its full name', async () => {
  await mountEditor(everyShape);

  const placeholder = within(workspace()).getByRole('treeitem', { name: 'gone.kit 2' });
  const path = placeholder.querySelector('path');

  expect(path?.style.fill).toBe('var(--ui-border)');
});

test('block colours come only from the theme CSS variables', async () => {
  await mountEditor(everyShape);

  const repeat = within(workspace()).getByRole('treeitem', { name: 'repeat 3' });

  expect(repeat.querySelector('path')?.style.fill).toBe('var(--block-toy-moves-fill)');
});

test('a holder with two mouths shows a label row for each mouth', async () => {
  await mountEditor(everyShape);

  const ifElse = within(workspace()).getByRole('treeitem', { name: 'if' });

  expect(within(ifElse).getByText('then')).toBeTruthy();
  expect(within(ifElse).getByText('else')).toBeTruthy();
});

const PLANS: OutlinePlan[] = [
  {
    shape: 'command',
    bodyWidth: 100,
    height: 31.5,
    sockets: [{ top: 0, kind: 'plain' }],
    mouths: [],
  },
  {
    shape: 'holder',
    bodyWidth: 100,
    height: 115.5,
    sockets: [],
    mouths: [
      { top: 31.5, bottom: 63 },
      { top: 94.5, bottom: 126 },
    ],
  },
  { shape: 'start', bodyWidth: 100, height: 80, sockets: [], mouths: [{ top: 40, bottom: 71.5 }] },
  { shape: 'end', bodyWidth: 100, height: 37.5, sockets: [], mouths: [] },
  { shape: 'value', bodyWidth: 80, height: 31.5, sockets: [{ top: 0, kind: 'round' }], mouths: [] },
  { shape: 'yes-no', bodyWidth: 80, height: 31.5, sockets: [], mouths: [] },
];

test.each(PLANS)('the $shape outline matches its snapshot', (plan) => {
  expect(drawOutline(plan)).toMatchSnapshot();
});
