// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ExporterDefinition, PluginContents, Project } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { showWindow, SEA_WITH_PIECES } from './window-setup';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const exported: Project[] = [];

// Writes the project's stack count as text.
const COUNT: ExporterDefinition = {
  name: 'count',
  label: 'sea.count',
  extension: 'txt',
  mimeType: 'text/plain',
  run: (project) => {
    exported.push(project);
    return Promise.resolve(`stacks: ${project.stacks.length}`);
  },
};

// Asks for a headless render, which this window test has no engine for, so it fails.
const RENDERED: ExporterDefinition = {
  ...COUNT,
  name: 'rendered',
  label: 'sea.rendered',
  extension: 'mid',
  run: async (_project, ctx) => JSON.stringify(await ctx.render()),
};

// Finds nothing to save, says so in a notification, and gives back no file.
const NOTHING: ExporterDefinition = {
  ...COUNT,
  name: 'nothing',
  label: 'sea.nothing',
  run: (_project, ctx) => {
    ctx.api.notify('nothingToSave', { kind: 'warning' });
    return Promise.resolve(undefined);
  },
};

const SEA_WITH_EXTRAS: PluginContents = {
  ...SEA_WITH_PIECES,
  exporters: [COUNT, RENDERED, NOTHING],
  tools: [
    { name: 'net', title: 'sea.net', view: () => null, minWidth: 200, minHeight: 100 },
    { name: 'crab', title: 'sea.crab', view: () => null, minWidth: 200, minHeight: 100 },
  ],
};

function openSettings(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  return screen.getByRole('dialog', { name: 'Settings' });
}

// Downloads go through a link the browser clicks; the test keeps what would be saved.
function catchDownloads(): { names: string[] } {
  const downloads = { names: [] as string[] };
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.names.push(this.download);
  });
  return downloads;
}

test('Export… and Tools… show in Settings › Project once plugins add exporters and tools', async () => {
  await showWindow({ contents: SEA_WITH_EXTRAS });

  const actions = within(openSettings())
    .getAllByRole('listitem')
    .map((item) => item.textContent);

  expect(actions).toEqual([
    'New project',
    'My projects…',
    'Examples…',
    'Save to a file',
    'Export…',
    'Tools…',
    'Plugins and presets…',
    'Save as preset…',
    'Open preset…',
    'Keyboard shortcuts',
  ]);
});

test('Tools… lists the tools; picking one opens its window and closes Settings', async () => {
  const shown = await showWindow({ contents: SEA_WITH_EXTRAS });
  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Tools…' }));

  fireEvent.click(screen.getByRole('button', { name: 'Net' }));

  expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
  expect(shown.toolStore.read().map((open) => open.tool)).toEqual(['sea.net']);
});

function openList(action: string, title: string): HTMLElement {
  fireEvent.click(within(openSettings()).getByRole('button', { name: action }));
  return screen.getByRole('dialog', { name: title });
}

function buttonNames(list: HTMLElement): string[] {
  return within(list)
    .getAllByRole('button')
    .map((button) => button.textContent)
    .filter((name) => name !== '');
}

test('Tools… lists the tools A to Z, whatever order the plugins add them in', async () => {
  await showWindow({ contents: SEA_WITH_EXTRAS });

  const list = openList('Tools…', 'Tools');

  expect(buttonNames(list)).toEqual(['Crab', 'Net']);
});

test('the Tools search box keeps only the matching tools, and says so when none match', async () => {
  await showWindow({ contents: SEA_WITH_EXTRAS });
  const list = openList('Tools…', 'Tools');
  const search = within(list).getByRole('searchbox', { name: 'Find a tool' });

  fireEvent.change(search, { target: { value: 'ne' } });
  expect(buttonNames(list)).toEqual(['Net']);

  fireEvent.change(search, { target: { value: 'zzz' } });
  expect(within(list).getByText('No tools match your search.')).toBeTruthy();
});

test('Export… lists the file types A to Z, and its search box keeps only the matching ones', async () => {
  await showWindow({ contents: { ...SEA_WITH_EXTRAS, exporters: [RENDERED, COUNT] } });
  const list = openList('Export…', 'Export');

  expect(buttonNames(list)).toEqual(['Count.txt', 'Rendered.mid']);
  fireEvent.change(within(list).getByRole('searchbox', { name: 'Find a file type' }), {
    target: { value: 'rend' },
  });
  expect(buttonNames(list)).toEqual(['Rendered.mid']);
});

test('"An Export… action lists the exporters and downloads the result", named after the project', async () => {
  const shown = await showWindow({ contents: SEA_WITH_EXTRAS });
  const downloads = catchDownloads();
  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Export…' }));
  const list = screen.getByRole('dialog', { name: 'Export' });

  fireEvent.click(within(list).getByRole('button', { name: 'Count .txt' }));

  await waitFor(() => {
    expect(downloads.names).toEqual(['Untitled.txt']);
  });
  expect(exported.at(-1)).toBe(shown.program.read());
  expect(within(list).getByText('Count is ready.')).toBeTruthy();
  expect(shown.calls).toContainEqual(['stop']);
});

test("each export shows its plugin's icon before its name", async () => {
  await showWindow({ contents: SEA_WITH_EXTRAS });
  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Export…' }));
  const list = screen.getByRole('dialog', { name: 'Export' });

  const button = within(list).getByRole('button', { name: 'Count .txt' });

  expect(button.querySelector('svg.rbs-icon-wave')?.getAttribute('aria-hidden')).toBe('true');
});

test('an exporter that fails says so, reports the error, and nothing downloads', async () => {
  await showWindow({ contents: SEA_WITH_EXTRAS });
  const downloads = catchDownloads();
  const reported: unknown[] = [];
  window.reportError = (error) => reported.push(error);
  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Export…' }));

  fireEvent.click(screen.getByRole('button', { name: 'Rendered .mid' }));

  await waitFor(() => {
    expect(screen.getByText("Rendered couldn't be made.")).toBeTruthy();
  });
  expect(reported).toHaveLength(1);
  expect(downloads.names).toEqual([]);
});

test('an exporter with nothing to save shows only its own message, and nothing downloads', async () => {
  const shown = await showWindow({ contents: SEA_WITH_EXTRAS });
  const downloads = catchDownloads();
  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Export…' }));

  fireEvent.click(screen.getByRole('button', { name: 'Nothing .txt' }));

  await waitFor(() => {
    expect(shown.notifications.read()).toHaveLength(1);
  });
  expect(screen.queryByText("Nothing couldn't be made.")).toBeNull();
  expect(downloads.names).toEqual([]);
});
