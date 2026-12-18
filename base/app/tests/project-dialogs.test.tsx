// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeEmptyProject } from '@rbs/program';
import type { ExampleProject } from '../src/index';
import { showWindow } from './window-setup';

afterEach(cleanup);

// Picks an item from the project menu, which drops from the project title.
function chooseInProjectMenu(item: string): void {
  fireEvent.click(screen.getByRole('button', { name: /, project menu$/ }));
  const menu = screen.getByRole('dialog', { name: 'Project' });
  fireEvent.click(within(menu).getByText(item));
}

function openExamples(): HTMLElement {
  chooseInProjectMenu('Examples…');
  return screen.getByRole('dialog', { name: 'Examples' });
}

function makeExample(title: string, hasMissingBlocks: boolean): ExampleProject {
  const project = makeEmptyProject({ id: 'p_example', title, now: '', appVersion: '0.1.0' });
  return {
    title,
    hasMissingBlocks,
    read: () => Promise.resolve(JSON.stringify(project)),
    readAssetFile: () => Promise.resolve(undefined),
  };
}

function failingExample(error: Error): ExampleProject {
  return { ...makeExample('Swim', false), read: () => Promise.reject(error) };
}

test('Escape closes My Projects and gives focus back to the project title', async () => {
  await showWindow();
  const title = screen.getByRole('button', { name: /, project menu$/ });

  chooseInProjectMenu('Open…');
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'My Projects' }), { key: 'Escape' });

  expect(screen.queryByRole('dialog', { name: 'My Projects' })).toBeNull();
  expect(document.activeElement).toBe(title);
});

test('picking an example opens a copy as a new project, and closes Examples', async () => {
  const { projectStorage, program } = await showWindow({ examples: [makeExample('Swim', false)] });
  await projectStorage.openLastProject();
  // A named project: a blank one would go from My Projects once the example opens.
  await act(() => projectStorage.renameProject(program.read().id, 'Waves'));

  fireEvent.click(within(openExamples()).getByRole('button', { name: 'Swim' }));

  await waitFor(() => {
    expect(program.read().title).toBe('Swim');
  });
  expect(program.read().id).not.toBe('p_example');
  expect(await projectStorage.listProjects()).toHaveLength(2);
  expect(screen.queryByRole('dialog', { name: 'Examples' })).toBeNull();
});

test('an example with blocks the app lacks says so under its title', async () => {
  await showWindow({ examples: [makeExample('Mouse trap', true)] });

  const button = within(openExamples()).getByRole('button', { name: /^Mouse trap/ });

  expect(button.textContent).toBe("Mouse trapSome of its blocks aren't in the app yet");
});

test('an example that fails to open says so through the announcer, and its dialog stays open', async () => {
  const offline = failingExample(new TypeError('Failed to fetch'));
  const { announcer } = await showWindow({ examples: [offline] });
  const dialog = openExamples();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Swim' }));

  const problem = "This example couldn't be opened. Check you're online, then try again.";
  expect(await within(dialog).findByText(problem)).toBeTruthy();
  expect(announcer.read().assertive).toBe(problem);
  expect(within(dialog).getByRole('button', { name: 'Swim' }).hasAttribute('disabled')).toBe(false);
});

test('an example that fails with a bug reports the error instead of blaming the connection', async () => {
  const reported: unknown[] = [];
  window.reportError = (error) => reported.push(error);
  const { announcer } = await showWindow({ examples: [failingExample(new Error('a bug'))] });

  fireEvent.click(within(openExamples()).getByRole('button', { name: 'Swim' }));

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

  const swim = within(openExamples()).getByRole('button', { name: 'Swim' });
  fireEvent.click(swim);
  fireEvent.click(swim);

  await waitFor(() => {
    expect(program.read().title).toBe('Swim');
  });
  expect(readCount).toBe(1);
});

test('Examples lists the examples A to Z, and its search box keeps only the matching ones', async () => {
  await showWindow({ examples: [makeExample('Swim', false), makeExample('Clap', false)] });
  const dialog = openExamples();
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
