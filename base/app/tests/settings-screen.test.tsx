// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { revealTheme } from '../src/window/theme-reveal';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

// The circle reveal is kept, but swaps at once here, so a test can see each theme change go through it.
vi.mock('../src/window/theme-reveal', () => ({
  revealTheme: vi.fn((_origin: HTMLElement, _theme: string, swap: () => void) => {
    swap();
    return Promise.resolve();
  }),
}));

afterEach(cleanup);

function openSettings(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  return screen.getByRole('dialog', { name: 'Settings' });
}

test('Settings opens on General and lists its sections, then each plugin with settings', async () => {
  await showWindow();

  const dialog = openSettings();

  expect(within(dialog).getByRole('heading', { name: 'General', level: 3 })).toBeTruthy();
  const sections = within(dialog).getByRole('navigation');
  const names = within(sections)
    .getAllByRole('button')
    .map((button) => button.textContent);
  expect(names).toEqual(['General', 'Look and size', 'Blocks and tools', 'Sea']);
});

test('each section is a new page, so it opens at its top', async () => {
  await showWindow();
  const dialog = openSettings();
  const page = () => within(dialog).getByRole('heading', { level: 3 }).closest('section');
  const generalPage = page();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Look and size' }));

  expect(page()).not.toBe(generalPage);
});

test('the open section is marked as current', async () => {
  await showWindow();
  const dialog = openSettings();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Blocks and tools' }));

  expect(
    within(dialog).getByRole('button', { name: 'Blocks and tools' }).getAttribute('aria-current'),
  ).toBe('true');
  expect(within(dialog).getByRole('button', { name: 'General' }).getAttribute('aria-current')).toBe(
    'false',
  );
});

test('the Plugins section shows the plugins page in Settings, with no second dialog', async () => {
  await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Blocks and tools' }));

  expect(within(dialog).getByText('The plugins page')).toBeTruthy();
  expect(screen.getAllByRole('dialog')).toEqual([dialog]);
});

test("the plugins page opens a plugin's own section, with the focus on that section's button", async () => {
  await showWindow({ contents: SEA_WITH_PIECES });
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Blocks and tools' }));

  fireEvent.click(within(dialog).getByRole('button', { name: 'Open sea' }));

  expect(within(dialog).getByRole('heading', { name: 'Sea' })).toBeTruthy();
  await waitFor(() => {
    expect(document.activeElement).toBe(
      within(within(dialog).getByRole('navigation')).getByRole('button', { name: 'Sea' }),
    );
  });
});

test('picking a theme stores it and shows it as the circle reveal from the pressed choice', async () => {
  const { written } = await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Look and size' }));
  const dark = within(dialog).getByRole('radio', { name: 'Dark' });

  fireEvent.click(dark);

  expect(written).toEqual([['app.theme', 'dark']]);
  expect(dark).toHaveProperty('checked', true);
  expect(vi.mocked(revealTheme)).toHaveBeenLastCalledWith(
    dark.closest('label'),
    'dark',
    expect.any(Function),
  );
});

test('a plugin user setting is kept for this user, and its row does not say This project', async () => {
  const { written } = await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sea' }));

  const calm = within(dialog).getByRole('switch', { name: 'Calm' });
  fireEvent.click(calm);

  expect(calm.closest('.rbs-setting-row')?.textContent).not.toContain('This project');
  expect(written).toEqual([['sea.calm', true]]);
});

test('a project setting shows its value from the project, tagged "This project"', async () => {
  await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sea' }));

  const depth = within(dialog).getByRole('spinbutton', { name: 'Depth' });

  expect(depth).toHaveProperty('value', '3');
  expect(within(dialog).getByText('This project')).toBeTruthy();
  expect(within(dialog).getByText('How deep the sea is.')).toBeTruthy();
});

test('a slow speed outside 0.1 to 2 seconds is not kept', async () => {
  const { written } = await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'General' }));

  const box = within(dialog).getByRole('spinbutton', { name: 'Slow speed' });

  for (const typed of ['1', '19']) fireEvent.change(box, { target: { value: typed } });
  fireEvent.blur(box);
  expect(written).toEqual([]);

  fireEvent.change(box, { target: { value: '1.5' } });
  fireEvent.blur(box);
  expect(written).toEqual([['app.slowSpeed', 1.5]]);
});

test('the search box finds settings in every section, or says that none match', async () => {
  await showWindow();
  const dialog = openSettings();
  const box = within(dialog).getByRole('searchbox');

  fireEvent.change(box, { target: { value: 'deep' } });
  expect(within(dialog).getByRole('spinbutton', { name: 'Depth' })).toBeTruthy();
  expect(within(dialog).queryByRole('spinbutton', { name: 'Slow speed' })).toBeNull();

  fireEvent.change(box, { target: { value: 'zzz' } });
  expect(within(dialog).getByText('No settings match your search.')).toBeTruthy();
});

test('Esc closes the settings and focus goes back to the Settings button', async () => {
  const { calls } = await showWindow();
  const button = screen.getByRole('button', { name: 'Settings' });
  button.focus();
  const dialog = openSettings();

  fireEvent.keyDown(within(dialog).getByRole('searchbox'), { key: 'Escape' });

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(button);
  expect(calls.map((call) => call[0])).not.toContain('stop');
});

test('Esc still closes the settings when a button that greyed out dropped the focus to the page', async () => {
  await showWindow();
  openSettings();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

  fireEvent.keyDown(document.body, { key: 'Escape' });

  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a text setting with values to pick from is a dropdown of their words, and picking one changes the project', async () => {
  const boatName = {
    name: 'boat',
    label: 'sea.boat',
    scope: 'project',
    type: 'text',
    default: 'sea.dinghy',
    pickFrom: () => [
      { value: 'sea.dinghy', label: 'the dinghy' },
      { value: 'sea.raft', label: 'the raft' },
    ],
  } as const;
  const { program } = await showWindow({ contents: { ...SEA_WITH_PIECES, settings: [boatName] } });
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sea' }));

  const dropdown = within(dialog).getByRole('button', { name: /Boat/ });
  expect(dropdown.textContent).toContain('the dinghy');
  fireEvent.click(dropdown);
  fireEvent.click(screen.getByRole('option', { name: 'the raft' }));

  expect(program.read().settings).toEqual({ sea: { boat: 'sea.raft' } });
});

test("the phone's section dropdown names the open section and opens another", async () => {
  await showWindow();
  const dialog = openSettings();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Settings General' }));
  fireEvent.click(screen.getByRole('option', { name: 'Sea' }));

  expect(within(dialog).getByRole('heading', { name: 'Sea', level: 3 })).toBeTruthy();
  expect(within(dialog).getByRole('button', { name: 'Settings Sea' })).toBeTruthy();
});
