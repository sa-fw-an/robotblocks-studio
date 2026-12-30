// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ExporterDefinition, PluginContents } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { addSwim } from './test-base';
import { showWindow } from './window-setup';
import { catchDownloads } from './window-fakes';
import { SEA_WITH_PIECES } from './sea-pieces';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// Chrome and Edge have file pickers, so Download a file can write back to a file and Download a copy picks a new one.
function giveFilePickers(): void {
  vi.stubGlobal('showOpenFilePicker', vi.fn());
  vi.stubGlobal('showSaveFilePicker', vi.fn());
}

// Writes the project's stack count as text.
const COUNT: ExporterDefinition = {
  name: 'count',
  label: 'sea.count',
  extension: 'txt',
  mimeType: 'text/plain',
  run: (project) => Promise.resolve(`stacks: ${project.stacks.length}`),
};

const SEA_WITH_EXPORT: PluginContents = { ...SEA_WITH_PIECES, exporters: [COUNT] };

async function openMenu(contents?: PluginContents) {
  const shown = await showWindow({ contents });
  await shown.projectStorage.openLastProject();
  const title = await screen.findByRole('button', { name: 'Untitled project, project menu' });
  fireEvent.click(title);
  return { ...shown, title, menu: screen.getByRole('dialog', { name: 'Project' }) };
}

function listItems(menu: HTMLElement): (string | null)[] {
  return within(menu)
    .getAllByRole('button')
    .filter((button) => button.classList.contains('rbs-project-menu-item'))
    .map((button) => button.textContent);
}

test('the menu lists Download a file, Download a copy, Open…, New, Examples… and Export…, each with a line of help', async () => {
  giveFilePickers();
  const { menu } = await openMenu(SEA_WITH_EXPORT);

  expect(listItems(menu)).toEqual([
    'Download a fileYour project saves by itself. A file is yours to keep or share.',
    'Download a copyA second file, under a name you choose.',
    'Open…A project from My Projects or a file.',
    'NewStart with a few blocks to play.',
    'Examples…Ready-made projects to play and change.',
    'Export…A picture, a sound or a file.',
  ]);
});

test('without file pickers every save is a new download, so the menu has no Download a copy', async () => {
  const { menu } = await openMenu();

  expect(listItems(menu)).toEqual([
    'Download a fileYour project saves by itself. A file is yours to keep or share.',
    'Open…A project from My Projects or a file.',
    'NewStart with a few blocks to play.',
    'Examples…Ready-made projects to play and change.',
  ]);
});

test('each item starts with its own icon, hidden from screen readers', async () => {
  giveFilePickers();
  const { menu } = await openMenu();

  const icons = within(menu)
    .getAllByRole('button')
    .filter((button) => button.classList.contains('rbs-project-menu-item'))
    .map((button) => button.querySelector('svg.rbs-icon'));

  expect(icons.map((icon) => icon?.getAttribute('class'))).toEqual([
    'rbs-icon rbs-icon-download',
    'rbs-icon rbs-icon-saveCopy',
    'rbs-icon rbs-icon-open',
    'rbs-icon rbs-icon-newFile',
    'rbs-icon rbs-icon-examples',
  ]);
  expect(icons.every((icon) => icon?.getAttribute('aria-hidden') === 'true')).toBe(true);
});

test('the title says the menu is open while it is', async () => {
  const { title } = await openMenu();

  expect(title.getAttribute('aria-expanded')).toBe('true');
});

test('a press outside closes the menu', async () => {
  await openMenu();

  fireEvent.pointerDown(document.body);

  expect(screen.queryByRole('dialog', { name: 'Project' })).toBeNull();
});

test('Examples… closes the menu and opens the examples', async () => {
  const { menu } = await openMenu();

  fireEvent.click(within(menu).getByRole('button', { name: /^Examples…/ }));

  expect(screen.queryByRole('dialog', { name: 'Project' })).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Examples' })).toBeTruthy();
});

test('Open… opens My Projects', async () => {
  const { menu } = await openMenu();

  fireEvent.click(within(menu).getByRole('button', { name: /^Open…/ }));

  expect(screen.getByRole('dialog', { name: 'My Projects' })).toBeTruthy();
});

test('New starts a new project', async () => {
  const shown = await openMenu();
  shown.program.apply(addSwim('b1'));
  const oldId = shown.program.read().id;

  fireEvent.click(within(shown.menu).getByRole('button', { name: /^New/ }));

  await waitFor(() => {
    expect(shown.program.read().id).not.toBe(oldId);
  });
});

test('Export… opens the file types under it; picking one makes the file', async () => {
  const downloads = catchDownloads();
  const { menu } = await openMenu(SEA_WITH_EXPORT);

  const exportItem = within(menu).getByRole('button', { name: /^Export…/ });
  fireEvent.click(exportItem);
  expect(exportItem.getAttribute('aria-expanded')).toBe('true');
  await act(async () => {
    fireEvent.click(within(menu).getByRole('button', { name: /^Count/ }));
    await Promise.resolve();
  });

  await waitFor(() => {
    expect(downloads).toEqual(['Untitled.txt']);
  });
  expect(screen.queryByRole('dialog', { name: 'Project' })).toBeNull();
});

test('New says so when the browser is out of space, and the open project stays', async () => {
  const shown = await openMenu();
  const full = new DOMException('The disk is full', 'QuotaExceededError');
  vi.spyOn(shown.projectStorage, 'newProject').mockRejectedValue(full);

  fireEvent.click(within(shown.menu).getByRole('button', { name: /^New/ }));

  expect(await screen.findByText(/Your browser is out of space/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Download' })).toBeTruthy();
});
