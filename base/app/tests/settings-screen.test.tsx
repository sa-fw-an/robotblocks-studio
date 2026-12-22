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

test('Settings lists General, Look and size, Online and Blocks and tools, then each plugin with settings', async () => {
  await showWindow();

  const dialog = openSettings();

  const sections = within(dialog).getByRole('navigation');
  const names = within(sections)
    .getAllByRole('button')
    .map((button) => button.textContent);
  expect(names).toEqual(['General', 'Look and size', 'Online', 'Blocks and tools', 'Sea']);
});

test('Settings opens on its General section', async () => {
  await showWindow();

  const dialog = openSettings();

  expect(within(dialog).getByRole('heading', { name: 'General', level: 3 })).toBeTruthy();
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

test('General no longer shows What you make, which lives under Blocks and tools', async () => {
  await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'General' }));

  expect(within(dialog).queryByText('What you make')).toBeNull();
});

test('Online has the server address and how its connection is, and General does not', async () => {
  await showWindow();
  const dialog = openSettings();
  expect(within(dialog).queryByRole('textbox', { name: 'Server address' })).toBeNull();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Online' }));

  expect(within(dialog).getByRole('textbox', { name: 'Server address' })).toBeTruthy();
  expect(within(dialog).getByRole('status').textContent).toBe('Working on your own.');
});

test('the Plugins section shows the plugins page in Settings, with no second dialog', async () => {
  await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Blocks and tools' }));

  expect(within(dialog).getByText('The plugins page')).toBeTruthy();
  expect(screen.getAllByRole('dialog')).toEqual([dialog]);
});

test("the plugins page can open a plugin's own settings section", async () => {
  await showWindow({ contents: SEA_WITH_PIECES });
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Blocks and tools' }));

  fireEvent.click(within(dialog).getByRole('button', { name: 'Open sea' }));

  expect(within(dialog).getByRole('heading', { name: 'Sea' })).toBeTruthy();
});

test('a section opened from the page takes the focus to its own button, as the opening button has gone', async () => {
  await showWindow({ contents: SEA_WITH_PIECES });
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Blocks and tools' }));

  fireEvent.click(within(dialog).getByRole('button', { name: 'Open sea' }));

  await waitFor(() => {
    expect(document.activeElement).toBe(
      within(within(dialog).getByRole('navigation')).getByRole('button', { name: 'Sea' }),
    );
  });
});

test('each Settings section shows its icon before its name', async () => {
  await showWindow();

  const sections = within(openSettings()).getByRole('navigation');

  const icons = within(sections)
    .getAllByRole('button')
    .map((button) => button.querySelector('svg.rbs-icon')?.getAttribute('class'));
  expect(icons).toEqual([
    'rbs-icon rbs-icon-slider',
    'rbs-icon rbs-icon-eye',
    'rbs-icon rbs-icon-globe',
    'rbs-icon rbs-icon-puzzle',
    'rbs-icon rbs-icon-wave',
  ]);
});

test('a settings search that finds nothing says so under the settings icon', async () => {
  await showWindow();
  const dialog = openSettings();

  fireEvent.change(within(dialog).getByRole('searchbox'), { target: { value: 'zzz' } });

  const empty = within(dialog).getByText('No settings match your search.');
  expect(empty.querySelector('svg.rbs-icon-settings')).not.toBeNull();
});

test('picking a theme changes it at once and stores it for this user', async () => {
  const { written } = await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Look and size' }));

  fireEvent.click(within(dialog).getByRole('radio', { name: 'Dark' }));

  expect(written).toEqual([['app.theme', 'dark']]);
  expect(within(dialog).getByRole('radio', { name: 'Dark' })).toHaveProperty('checked', true);
});

test('a theme change grows as the circle reveal from the choice that was pressed', async () => {
  await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Look and size' }));

  fireEvent.click(within(dialog).getByRole('radio', { name: 'Dark' }));

  const dark = within(dialog).getByRole('radio', { name: 'Dark' }).closest('label');
  expect(vi.mocked(revealTheme)).toHaveBeenLastCalledWith(dark, 'dark', expect.any(Function));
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

  fireEvent.change(within(dialog).getByRole('spinbutton', { name: 'Slow speed' }), {
    target: { value: '9' },
  });
  fireEvent.change(within(dialog).getByRole('spinbutton', { name: 'Slow speed' }), {
    target: { value: '1.5' },
  });

  expect(written).toEqual([['app.slowSpeed', 1.5]]);
});

test('the search box finds settings in every section', async () => {
  await showWindow();
  const dialog = openSettings();

  fireEvent.change(within(dialog).getByRole('searchbox'), { target: { value: 'deep' } });

  expect(within(dialog).getByRole('spinbutton', { name: 'Depth' })).toBeTruthy();
  expect(within(dialog).queryByRole('spinbutton', { name: 'Slow speed' })).toBeNull();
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

test('"Stop works from a dialog": the settings screen leaves Stop pressable', async () => {
  const { calls } = await showWindow();
  openSettings();

  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));

  expect(calls).toContainEqual(['stop']);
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
