// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { PluginApi } from '@rbs/plugin-api';
import { makeEmptyProject } from '@rbs/program';
import type { ExampleProject } from '../src/index';
import { SEA_WITH_PIECES, showWindow } from './window-setup';

afterEach(cleanup);

function openSettings(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  return screen.getByRole('dialog', { name: 'Settings' });
}

test('there is no separate app menu: Settings opens on its Project section with the project actions', async () => {
  await showWindow();

  const settings = openSettings();

  expect(screen.queryByRole('button', { name: 'Menu' })).toBeNull();
  expect(within(settings).getByRole('heading', { name: 'Project' })).toBeTruthy();
  const actions = within(settings)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
  expect(actions).toEqual([
    'New project',
    'My projects…',
    'Examples…',
    'Save to a file',
    'Plugins and presets…',
    'Save as preset…',
    'Open preset…',
    'Keyboard shortcuts',
  ]);
});

test('every project action starts with its own icon, hidden from screen readers', async () => {
  await showWindow();

  const rows = within(openSettings()).getAllByRole('listitem');

  const icons = rows.map((row) => row.querySelector('button > svg.rbs-icon'));
  expect(icons.map((icon) => icon?.getAttribute('class'))).toEqual([
    'rbs-icon rbs-icon-newFile',
    'rbs-icon rbs-icon-folder',
    'rbs-icon rbs-icon-book',
    'rbs-icon rbs-icon-download',
    'rbs-icon rbs-icon-puzzle',
    'rbs-icon rbs-icon-bookmark',
    'rbs-icon rbs-icon-upload',
    'rbs-icon rbs-icon-keyboard',
  ]);
  expect(icons.every((icon) => icon?.getAttribute('aria-hidden') === 'true')).toBe(true);
});

test("a plugin's Settings action shows the icon it names", async () => {
  const action = { name: 'dive', label: 'sea.crab', icon: 'compass', act: () => undefined };
  await showWindow({ contents: { ...SEA_WITH_PIECES, settingsActions: [action] } });

  const button = within(openSettings()).getByRole('button', { name: 'Crab' });

  expect(button.querySelector('svg.rbs-icon-compass')).not.toBeNull();
});

test("a plugin's Settings action closes Settings, then runs with the plugin's own api", async () => {
  const usedApis: PluginApi[] = [];
  const action = { name: 'dive', label: 'sea.crab', act: (api: PluginApi) => usedApis.push(api) };
  const { kernel } = await showWindow({
    contents: { ...SEA_WITH_PIECES, settingsActions: [action] },
  });

  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Crab' }));

  expect(usedApis).toEqual([kernel.apiFor('sea')]);
  expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
});

test('New project in Settings opens a new, empty project and closes Settings', async () => {
  const { projectStorage, program } = await showWindow();
  await projectStorage.openLastProject();
  const firstId = program.read().id;

  fireEvent.click(within(openSettings()).getByRole('button', { name: 'New project' }));

  await waitFor(async () => {
    expect(await projectStorage.listProjects()).toHaveLength(2);
  });
  expect(program.read().id).not.toBe(firstId);
  expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
});

test('My projects opens over Settings; Escape closes only it and gives focus back', async () => {
  await showWindow();
  const myProjectsButton = within(openSettings()).getByRole('button', { name: 'My projects…' });
  myProjectsButton.focus();

  fireEvent.click(myProjectsButton);
  const dialog = screen.getByRole('dialog', { name: 'My Projects' });
  fireEvent.keyDown(dialog, { key: 'Escape' });

  expect(screen.queryByRole('dialog', { name: 'My Projects' })).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy();
  expect(document.activeElement).toBe(myProjectsButton);
});

function makeExample(title: string, hasMissingBlocks: boolean): ExampleProject {
  const project = makeEmptyProject({ id: 'p_example', title, now: '', appVersion: '0.1.0' });
  return {
    title,
    hasMissingBlocks,
    read: () => Promise.resolve(JSON.stringify(project)),
    readAssetFile: () => Promise.resolve(undefined),
  };
}

test('picking an example opens a copy as a new project, and closes Examples and Settings', async () => {
  const examples = [makeExample('Swim', false)];
  const { projectStorage, program } = await showWindow({ examples });
  await projectStorage.openLastProject();

  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Examples…' }));
  const dialog = screen.getByRole('dialog', { name: 'Examples' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Swim' }));

  await waitFor(() => {
    expect(program.read().title).toBe('Swim');
  });
  expect(program.read().id).not.toBe('p_example');
  expect(await projectStorage.listProjects()).toHaveLength(2);
  expect(screen.queryByRole('dialog', { name: 'Examples' })).toBeNull();
  expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
});

test('an example with blocks the app lacks says so under its title', async () => {
  await showWindow({ examples: [makeExample('Mouse trap', true)] });

  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Examples…' }));

  const dialog = screen.getByRole('dialog', { name: 'Examples' });
  expect(within(dialog).getByRole('button', { name: /^Mouse trap/ }).textContent).toBe(
    "Mouse trapSome of its blocks aren't in the app yet",
  );
});

test('an example that fails to open says so through the announcer, and its dialog stays open', async () => {
  const failing = {
    title: 'Swim',
    hasMissingBlocks: false,
    read: () => Promise.reject(new TypeError('Failed to fetch')),
    readAssetFile: () => Promise.resolve(undefined),
  };
  const { announcer } = await showWindow({ examples: [failing] });

  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Examples…' }));
  const dialog = screen.getByRole('dialog', { name: 'Examples' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Swim' }));

  const problem = "This example couldn't be opened. Check you're online, then try again.";
  expect(await within(dialog).findByText(problem)).toBeTruthy();
  expect(announcer.read().assertive).toBe(problem);
  expect(within(dialog).getByRole('button', { name: 'Swim' }).hasAttribute('disabled')).toBe(false);
});

test('an example that fails with a bug reports the error instead of blaming the connection', async () => {
  const broken = {
    title: 'Swim',
    hasMissingBlocks: false,
    read: () => Promise.reject(new Error('a bug')),
    readAssetFile: () => Promise.resolve(undefined),
  };
  const reported: unknown[] = [];
  window.reportError = (error) => reported.push(error);
  const { announcer } = await showWindow({ examples: [broken] });

  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Examples…' }));
  fireEvent.click(
    within(screen.getByRole('dialog', { name: 'Examples' })).getByRole('button', { name: 'Swim' }),
  );

  await waitFor(() => {
    expect(reported).toHaveLength(1);
  });
  expect(announcer.read().assertive).toBe('');
});

test('clicking an example twice opens only one copy', async () => {
  const example = makeExample('Swim', false);
  let readCount = 0;
  const counted = {
    ...example,
    read: () => {
      readCount += 1;
      return example.read();
    },
  };
  const { program } = await showWindow({ examples: [counted] });

  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Examples…' }));
  const swim = within(screen.getByRole('dialog', { name: 'Examples' })).getByRole('button', {
    name: 'Swim',
  });
  fireEvent.click(swim);
  fireEvent.click(swim);

  await waitFor(() => {
    expect(program.read().title).toBe('Swim');
  });
  expect(readCount).toBe(1);
});

test('Plugins and presets in Settings closes Settings and opens the plugins screen', async () => {
  const { openedPlugins } = await showWindow();

  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Plugins and presets…' }));

  expect(openedPlugins).toEqual(['plugins']);
  expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
});

test('searching settings leaves the project actions out', async () => {
  await showWindow();
  const settings = openSettings();

  fireEvent.change(within(settings).getByRole('searchbox'), { target: { value: 'theme' } });

  expect(within(settings).queryByRole('button', { name: 'New project' })).toBeNull();
});

test('Keyboard shortcuts in Settings lists the keys in groups, in a dialog that takes focus', async () => {
  await showWindow();

  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Keyboard shortcuts' }));

  const dialog = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
  const blocks = within(dialog).getByRole('table', { name: 'Blocks' });
  expect(within(blocks).getByRole('row', { name: 'Alt Arrow keys Move the view' })).toBeDefined();
  expect(within(dialog).getAllByRole('table')).toHaveLength(3);
  expect(document.activeElement).toBe(dialog);
});

test('Examples lists the examples A to Z, and its search box keeps only the matching ones', async () => {
  await showWindow({ examples: [makeExample('Swim', false), makeExample('Clap', false)] });
  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Examples…' }));
  const dialog = screen.getByRole('dialog', { name: 'Examples' });
  const titles = () =>
    within(dialog)
      .getAllByRole('listitem')
      .map((item) => item.textContent);

  expect(titles()).toEqual(['Clap', 'Swim']);
  fireEvent.change(within(dialog).getByRole('searchbox', { name: 'Find an example' }), {
    target: { value: 'sw' },
  });
  expect(titles()).toEqual(['Swim']);
});
