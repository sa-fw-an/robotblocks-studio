// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

afterEach(cleanup);

const emptyProject = makeToyProject({}, []);

function searchBox(): HTMLElement {
  return screen.getByRole('searchbox', { name: 'Search blocks' });
}

test('the search box shows a search icon inside it', async () => {
  await mountEditor(emptyProject);

  expect(searchBox().parentElement?.querySelector('.rbs-icon-search')).not.toBeNull();
});

test('the clear button empties the search, brings the tree back and keeps focus in the box', async () => {
  await mountEditor(emptyProject);
  expect(screen.queryByRole('button', { name: 'Clear the search' })).toBeNull();
  fireEvent.change(searchBox(), { target: { value: 'word' } });

  fireEvent.click(screen.getByRole('button', { name: 'Clear the search' }));

  expect(searchBox()).toHaveProperty('value', '');
  expect(document.activeElement).toBe(searchBox());
  expect(screen.getByRole('tree', { name: 'Palettes' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Clear the search' })).toBeNull();
});

test('one small icon button with a tip, beside the search box, opens or closes every row', async () => {
  await mountEditor(emptyProject);
  const row = searchBox().closest('.rbs-search-row');

  const button = screen.getByRole('button', { name: 'Expand all' });

  expect(button.dataset.tip).toBe('Expand all');
  expect(button.querySelector('.rbs-icon-expandAll')).not.toBeNull();
  expect(row?.contains(button)).toBe(true);
  expect(screen.queryByRole('button', { name: 'Collapse all' })).toBeNull();
});

test('the tree button flips to Collapse all once every row is open, and back after closing them', async () => {
  await mountEditor(emptyProject);

  fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
  const button = screen.getByRole('button', { name: 'Collapse all' });
  expect(button.dataset.tip).toBe('Collapse all');
  expect(button.querySelector('.rbs-icon-collapseAll')).not.toBeNull();
  expect(screen.queryByRole('button', { name: 'Expand all' })).toBeNull();

  fireEvent.click(button);
  expect(screen.getByRole('button', { name: 'Expand all' })).toBeTruthy();
});
