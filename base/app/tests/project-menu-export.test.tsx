// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ExporterDefinition, PluginContents, Project } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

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

// Shows its bar half full, then works until the user cancels.
const LONG: ExporterDefinition = {
  ...COUNT,
  name: 'long',
  label: 'sea.long',
  run: (_project, ctx) => {
    ctx.showProgress(0.5);
    return new Promise((resolve) => {
      ctx.signal.addEventListener('abort', () => {
        resolve(undefined);
      });
    });
  },
};

const SEA_WITH_EXPORTS: PluginContents = {
  ...SEA_WITH_PIECES,
  exporters: [RENDERED, NOTHING, COUNT, LONG],
};

// Opens the project menu and its Export… list, and gives back the list.
async function openExports() {
  const shown = await showWindow({ contents: SEA_WITH_EXPORTS });
  fireEvent.click(screen.getByRole('button', { name: /, project menu$/ }));
  const menu = screen.getByRole('dialog', { name: 'Project' });
  const exportItem = within(menu).getByRole('button', { name: /^Export…/ });
  fireEvent.click(exportItem);
  const list = document.getElementById(exportItem.getAttribute('aria-controls') ?? '');
  if (list === null) throw new Error('Export… opened no list');
  return { ...shown, list };
}

// Downloads go through a link the browser clicks; the test keeps what would be saved.
function catchDownloads(): string[] {
  const names: string[] = [];
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  return names;
}

test('Export… lists the file types A to Z, each with its file ending', async () => {
  const { list } = await openExports();

  const names = within(list)
    .getAllByRole('button')
    .map((button) => button.textContent);

  expect(names).toEqual([
    'CountA .txt file',
    'LongA .txt file',
    'NothingA .txt file',
    'RenderedA .mid file',
  ]);
});

test('picking a file type stops the program, exports this project and downloads it named after the project', async () => {
  const downloads = catchDownloads();
  const shown = await openExports();

  fireEvent.click(within(shown.list).getByText('Count'));

  await waitFor(() => {
    expect(downloads).toEqual(['Untitled.txt']);
  });
  expect(exported.at(-1)).toBe(shown.program.read());
  expect(shown.calls).toContainEqual(['stop']);
});

test('a finished export says it is ready through the announcer', async () => {
  catchDownloads();
  const { list, announcer } = await openExports();

  fireEvent.click(within(list).getByText('Count'));

  await waitFor(() => {
    expect(announcer.read().polite).toBe('Count is ready.');
  });
});

test('an exporter that fails says so, reports the error, and nothing downloads', async () => {
  const downloads = catchDownloads();
  const reported: unknown[] = [];
  window.reportError = (error) => reported.push(error);
  const { list } = await openExports();

  fireEvent.click(within(list).getByText('Rendered'));

  await waitFor(() => {
    expect(screen.getByText("Rendered couldn't be made.")).toBeTruthy();
  });
  expect(reported).toHaveLength(1);
  expect(downloads).toEqual([]);
});

test('an exporter with nothing to save shows only its own message, and nothing downloads', async () => {
  const downloads = catchDownloads();
  const { list, notifications } = await openExports();

  fireEvent.click(within(list).getByText('Nothing'));

  await waitFor(() => {
    expect(notifications.read()).toHaveLength(1);
  });
  expect(screen.queryByText("Nothing couldn't be made.")).toBeNull();
  expect(downloads).toEqual([]);
});

test('a long export shows a bar, and Cancel ends it with no download', async () => {
  const downloads = catchDownloads();
  const { list, announcer } = await openExports();
  fireEvent.click(within(list).getByText('Long'));
  const bar = await screen.findByRole('progressbar', { name: 'Making Long…' });
  expect(bar).toHaveProperty('value', 0.5);

  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  await waitFor(() => {
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
  expect(announcer.read().polite).toBe('Long was cancelled.');
  expect(downloads).toEqual([]);
});
