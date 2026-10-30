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

test('Expand all and Collapse all are small icon buttons with tips, beside the search box', async () => {
  await mountEditor(emptyProject);
  const row = searchBox().closest('.rbs-search-row');

  for (const [name, icon] of [
    ['Expand all', 'expandAll'],
    ['Collapse all', 'collapseAll'],
  ]) {
    const button = screen.getByRole('button', { name });
    expect(button.dataset.tip).toBe(name);
    expect(button.querySelector(`.rbs-icon-${icon}`)).not.toBeNull();
    expect(row?.contains(button)).toBe(true);
  }
});
