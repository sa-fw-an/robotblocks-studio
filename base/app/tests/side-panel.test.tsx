// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const WITH_A_TOOL = {
  ...SEA_WITH_PIECES,
  tools: [{ name: 'net', title: 'sea.net', view: () => null, minWidth: 100, minHeight: 100 }],
};

function panel(): HTMLElement {
  return screen.getByRole('region', { name: 'Side panel' });
}

function rail(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Palettes and tools' });
}

function tab(name: string): HTMLElement {
  return within(panel()).getByRole('button', { name });
}

test('only one of the side panel and the rail shows, and the one that shows has Tools and Add', async () => {
  await showWindow({});
  expect(rail().dataset.closed).toBe('true');
  expect(panel().dataset.closed).toBeUndefined();
  expect(within(panel()).getByRole('button', { name: 'Add' })).toBeTruthy();
  expect(within(rail()).queryByRole('button', { name: 'Add' })).toBeNull();

  fireEvent.click(within(panel()).getByRole('button', { name: 'Hide the side panel' }));

  expect(rail().dataset.closed).toBeUndefined();
  expect(panel().dataset.closed).toBe('true');
  expect(within(rail()).getByRole('button', { name: 'Tools' })).toBeTruthy();
  expect(within(rail()).getByRole('button', { name: 'Add' })).toBeTruthy();
});

test('the Tools tab shows the tools list in the side panel, remembered for this user', async () => {
  const { written } = await showWindow({ contents: WITH_A_TOOL });

  fireEvent.click(tab('Tools'));

  expect(tab('Tools').getAttribute('aria-pressed')).toBe('true');
  expect(tab('Blocks').getAttribute('aria-pressed')).toBe('false');
  expect(within(panel()).getByRole('button', { name: /Net/ })).toBeTruthy();
  expect(written).toContainEqual(['app.sidePanel', 'tools']);
});

test('picking a tool in the side panel opens its window', async () => {
  const shown = await showWindow({ contents: WITH_A_TOOL, stored: { 'app.sidePanel': 'tools' } });

  fireEvent.click(within(panel()).getByRole('button', { name: /Net/ }));

  expect(shown.toolStore.read().map((open) => open.tool)).toEqual(['sea.net']);
});

test('Turn on tools in the Tools panel opens Settings at Blocks and tools, scrolled to the Tools group', async () => {
  const scrolledTo: Element[] = [];
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
    scrolledTo.push(this);
  });
  await showWindow({ stored: { 'app.sidePanel': 'tools' } });

  fireEvent.click(within(panel()).getByRole('button', { name: 'Turn on tools' }));

  const settings = screen.getByRole('dialog', { name: 'Settings' });
  expect(
    within(settings).getByRole('heading', { name: 'Blocks and tools', level: 3 }),
  ).toBeTruthy();
  expect(scrolledTo.map((element) => element.getAttribute('data-plugin-group'))).toEqual(['tools']);
});

test('the rail’s Tools button opens the hidden side panel on the tools', async () => {
  await showWindow({ stored: { 'app.paletteBarClosed': true } });

  fireEvent.click(within(rail()).getByRole('button', { name: 'Tools' }));

  expect(panel().dataset.closed).toBeUndefined();
  expect(tab('Tools').getAttribute('aria-pressed')).toBe('true');
});

test('the blocks stay drawn, out of sight, while another view shows', async () => {
  await showWindow({ stored: { 'app.sidePanel': 'moreTools' } });

  expect(within(panel()).getByRole('heading', { name: 'More tools' })).toBeTruthy();
  const blocks = panel().querySelector<HTMLElement>('.rbs-palette-scroll');
  expect(blocks?.hidden).toBe(true);
  expect(blocks?.textContent).toBe('palettes');
});

test("a plugin's api.tools.showPalette brings the blocks back to the side panel", async () => {
  const shown = await showWindow({ stored: { 'app.sidePanel': 'tools' } });

  act(() => {
    shown.kernel.apiFor('sea').tools.showPalette('sea.waves');
  });

  expect(tab('Blocks').getAttribute('aria-pressed')).toBe('true');
});

test("a plugin's api.tools.openSettings opens Settings at Online", async () => {
  const shown = await showWindow({});

  act(() => {
    shown.kernel.apiFor('sea').tools.openSettings();
  });

  const settings = screen.getByRole('dialog', { name: 'Settings' });
  expect(within(settings).getByRole('heading', { name: 'Online' })).toBeTruthy();
});

test('a view stored long ago that no longer exists starts on the blocks', async () => {
  await showWindow({ stored: { 'app.sidePanel': 'drawer' } });

  expect(tab('Blocks').getAttribute('aria-pressed')).toBe('true');
});
