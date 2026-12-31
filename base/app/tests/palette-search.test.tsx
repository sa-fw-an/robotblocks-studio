// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

afterEach(cleanup);

const emptyProject = makeToyProject({}, []);
const oneStep = makeToyProject({ a: { name: 'toy.step', slots: { far: 1 } } }, [
  { top: 'a', x: 0, y: 0 },
]);

function searchBox(): HTMLElement {
  return screen.getByRole('searchbox', { name: 'Search blocks' });
}

function search(words: string): void {
  fireEvent.change(searchBox(), { target: { value: words } });
}

// The blocks the search results show, in order, by the words a screen reader reads for each.
function foundBlocks(): string[] {
  const results = screen.getByRole('tree', { name: 'Search results' });
  return [...results.querySelectorAll('.rbs-palette-name')].map((name) => name.textContent);
}

test('search shows labels that start with the words, then a word that starts so, then slot names', async () => {
  await mountEditor(emptyProject);

  search('st');

  expect(foundBlocks()).toEqual([
    'start',
    'step 0',
    'stop',
    'repeat a step: repeat 2, step 0',
    'if no',
  ]);
});

test('search finds a block by its slot names last, after blocks whose label matches', async () => {
  await mountEditor(emptyProject);

  search('word');

  expect(foundBlocks()).toEqual(['word', 'say hi']);
});

test('search finds a block by another word for it, in the language on screen', async () => {
  await mountEditor(emptyProject, { toy: { repeat: { searchWords: 'bucle, otra vez' } } });

  search('bucle');
  expect(foundBlocks()).toEqual(['repeat 4', 'repeat a step: repeat 2, step 0']);

  search('loop');
  expect(screen.getByText('No blocks match')).toBeDefined();
});

test('a word typed without its accents finds the block, after every block that has it as typed', async () => {
  const words = {
    stop: { label: 'atrás' },
    repeat: { label: 'répéter' },
    tag: { label: 'atrasar' },
  };
  await mountEditor(emptyProject, { toy: words });

  search('atras');
  expect(foundBlocks()).toEqual(['atrasar', 'atrás']);

  search('atrás');
  expect(foundBlocks()).toEqual(['atrás', 'atrasar']);

  search('repeter');
  expect(foundBlocks()[0]).toBe('répéter 4');
});

test('search shows an exact label first, then a block with exactly that search word', async () => {
  await mountEditor(emptyProject);

  search('play');

  expect(foundBlocks().map((words) => words.split(' ')[0])).toEqual(['play', '+']);
});

test('the start of a search word comes after every label match', async () => {
  await mountEditor(emptyProject);

  search('ag');

  expect(foundBlocks()).toEqual(['tag', 'repeat 4', 'repeat a step: repeat 2, step 0']);
});

test.each([
  ['if else', 'if no'],
  ['if then', 'if no'],
  ['again repeat', 'repeat 4'],
  ['repeat times', 'repeat 4'],
])(
  'several typed words, "%s", find a block that shows or is known by each of them',
  async (words, block) => {
    await mountEditor(emptyProject);

    search(words);
    expect(foundBlocks()[0]).toBe(block);

    search(`${words} zzz`);
    expect(screen.getByText('No blocks match')).toBeDefined();
  },
);

test('Enter in the search box adds the top result in view as one edit step', async () => {
  const mounted = await mountEditor(emptyProject);
  search('word');

  fireEvent.keyDown(searchBox(), { key: 'Enter' });

  expect(Object.values(mounted.source.read().blocks)).toEqual([{ name: 'toy.word' }]);
});

test('Enter in the search box adds nothing when nothing is found', async () => {
  const mounted = await mountEditor(emptyProject);
  search('zzz');

  fireEvent.keyDown(searchBox(), { key: 'Enter' });

  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(0);
});

test('Enter that ends a typing composition, like for Japanese, adds nothing', async () => {
  const mounted = await mountEditor(emptyProject);
  search('word');

  fireEvent.keyDown(searchBox(), { key: 'Enter', isComposing: true });

  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(0);
});

test('Enter that Safari sends just after a composition ends adds nothing', async () => {
  const mounted = await mountEditor(emptyProject);
  search('word');

  fireEvent.compositionEnd(searchBox());
  fireEvent.keyDown(searchBox(), { key: 'Enter', isComposing: false });

  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(0);
});

test('after a composition ends and its key comes up, Enter adds the top result again', async () => {
  const mounted = await mountEditor(emptyProject);
  search('word');

  fireEvent.keyDown(searchBox(), { key: 'Enter', isComposing: true });
  fireEvent.compositionEnd(searchBox());
  fireEvent.keyUp(searchBox(), { key: 'Enter' });
  fireEvent.keyDown(searchBox(), { key: 'Enter' });

  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(1);
});

test('search finds My Blocks by their names', async () => {
  const mounted = await mountEditor(oneStep);
  const step = mounted.editor.fragments.copy(oneStep, ['a']);
  await mounted.userSettings.change('app.myBlocks', [
    { name: 'Walk', text: step },
    { name: 'Hop', text: step },
  ]);

  search('walk');

  const results = screen.getByRole('tree', { name: 'Search results' });
  expect(results.textContent).toContain('Walk');
  expect(results.textContent).not.toContain('Hop');
});
