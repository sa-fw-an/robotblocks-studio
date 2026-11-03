// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { listPalettes } from '../src/index';
import type { BlockEditor } from '../src/index';
import { BlockHelpList } from '../src/editor/block-help-list';
import { mountEditor } from './editor-mount';
import { makeToyProject } from './editor-test-base';

afterEach(cleanup);

async function showBlockHelp(isShown: (fullName: string) => boolean = () => true) {
  const { editor, kernel } = await mountEditor(makeToyProject({}, []));
  const shownEditor: BlockEditor = {
    ...editor,
    palettes: listPalettes(kernel, editor.findText, isShown),
  };
  const { container } = render(<BlockHelpList editor={shownEditor} showBlocks={() => undefined} />);
  return container;
}

function namesIn(element: HTMLElement): string[] {
  return [...element.querySelectorAll('.rbs-block-help-entry strong')].map(
    (name) => name.textContent,
  );
}

test('Block help lists each palette under its title, in palette order, with every block’s help words', async () => {
  const list = await showBlockHelp();

  const titles = [...list.querySelectorAll('h3')].map((title) => title.textContent);
  expect(titles).toEqual(['Moves', 'Sums']);
  // The toy action has no words, so its text key stands in for them.
  expect(namesIn(list).slice(0, 4)).toEqual(['start', 'toy.action.label', 'step', 'say']);
  expect(within(list).getByText('Steps forward.')).toBeTruthy();
});

test('Block help draws each block as the palette does', async () => {
  const list = await showBlockHelp();

  const firstRow = list.querySelector('.rbs-block-help-entry');
  expect(firstRow?.querySelector('.rbs-palette-frame .rbs-outline')).toBeTruthy();
});

test('searching Block help shows one A to Z list of the blocks whose name or help words match', async () => {
  const list = await showBlockHelp();

  fireEvent.change(screen.getByRole('searchbox', { name: 'Find a block' }), {
    target: { value: 'adds' },
  });

  expect(list.querySelectorAll('h3')).toHaveLength(0);
  expect(namesIn(list)).toEqual(['+', 'sum']);
});

test('a search that matches nothing says so', async () => {
  await showBlockHelp();

  fireEvent.change(screen.getByRole('searchbox', { name: 'Find a block' }), {
    target: { value: 'zebra' },
  });

  expect(screen.getByText('No blocks match your search.')).toBeTruthy();
});

test('a block the preset hides has no help in Block help', async () => {
  const list = await showBlockHelp((fullName) => fullName !== 'toy.say');

  expect(namesIn(list)).not.toContain('say');
  expect(namesIn(list)).toContain('step');
});
