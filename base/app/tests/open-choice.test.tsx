// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeEmptyProject } from '@rbs/program';
import type { ExampleProject } from '../src/index';
import { addSwim } from './test-base';
import { showWindow } from './window-setup';

afterEach(cleanup);

const QUESTION = 'Replace or merge?';

// An example with one swim block at 0, 0.
function makeSwimExample(): ExampleProject {
  const empty = makeEmptyProject({ id: 'p_example', title: 'Swim', now: '', appVersion: '0.1.0' });
  const project = {
    ...empty,
    blocks: { e1: { name: 'sea.swim', slots: { far: 9 } } },
    stacks: [{ top: 'e1', x: 0, y: 0 }],
  };
  return {
    title: 'Swim',
    group: 'songs',
    isStarter: false,
    picture: undefined,
    hasMissingBlocks: false,
    read: () => Promise.resolve(JSON.stringify(project)),
    readAssetFile: () => Promise.resolve(undefined),
  };
}

// The project menu drops from the project title.
function chooseInProjectMenu(item: string): void {
  fireEvent.click(screen.getByRole('button', { name: /, project menu$/ }));
  const menu = screen.getByRole('dialog', { name: 'Project' });
  fireEvent.click(within(menu).getByText(item));
}

// Opens a project with one block, then picks the Swim example from the project menu.
async function pickExampleOverBlocks() {
  const shown = await showWindow({ examples: [makeSwimExample()] });
  await shown.projectStorage.openLastProject();
  shown.program.apply(addSwim('b1'));
  const before = shown.program.read();
  chooseInProjectMenu('Examples…');
  const examples = screen.getByRole('dialog', { name: 'Examples' });
  fireEvent.click(within(examples).getByRole('button', { name: 'Swim' }));
  return { ...shown, before };
}

async function answer(words: string): Promise<void> {
  const question = await screen.findByRole('alertdialog', { name: QUESTION });
  fireEvent.click(within(question).getByRole('button', { name: words }));
}

test('opening an example while this project has blocks asks Replace, Merge or Cancel', async () => {
  await pickExampleOverBlocks();

  const question = await screen.findByRole('alertdialog', { name: QUESTION });

  expect(question.textContent).toContain("this project's settings stay");
  expect(question.textContent).toContain('waits in Recently deleted for 30 days');
  const buttons = within(question).getAllByRole('button');
  expect(buttons.map((button) => button.textContent)).toEqual(['Cancel', 'Merge', 'Replace']);
  expect(document.activeElement?.textContent).toBe('Replace');
});

test('opening an example over an empty project opens it at once, without asking', async () => {
  const { projectStorage, program } = await showWindow({ examples: [makeSwimExample()] });
  await projectStorage.openLastProject();

  chooseInProjectMenu('Examples…');
  fireEvent.click(screen.getByRole('button', { name: 'Swim' }));

  await waitFor(() => {
    expect(program.read().title).toBe('Swim');
  });
  expect(screen.queryByRole('alertdialog', { name: QUESTION })).toBeNull();
});

test("Replace opens the example in this project's place, so My Projects keeps one card", async () => {
  const { program, before, projectStorage } = await pickExampleOverBlocks();

  await answer('Replace');

  await waitFor(() => {
    expect(program.read().title).toBe('Swim');
  });
  expect(program.read().id).toBe(before.id);
  expect(await projectStorage.listProjects()).toHaveLength(1);
});

test("Merge adds the example's blocks beside this project's, and closes Examples", async () => {
  const { program, before, projectStorage } = await pickExampleOverBlocks();

  await answer('Merge');

  await waitFor(() => {
    expect(Object.keys(program.read().blocks)).toHaveLength(2);
  });
  expect(program.read().id).toBe(before.id);
  expect(program.read().stacks.at(-1)).toMatchObject({ x: 900, y: 40 });
  expect(await projectStorage.listProjects()).toHaveLength(1);
  expect(screen.queryByRole('dialog', { name: 'Examples' })).toBeNull();
});

test('Cancel opens nothing, and Examples stays open to pick again', async () => {
  const { program, before } = await pickExampleOverBlocks();

  await answer('Cancel');

  const examples = screen.getByRole('dialog', { name: 'Examples' });
  const swim = within(examples).getByRole('button', { name: 'Swim' });
  await waitFor(() => {
    expect(swim.hasAttribute('disabled')).toBe(false);
  });
  expect(program.read()).toBe(before);
});

// A second stored project with a block, then the first one open again with a block of its own.
async function showMyProjectsWithTwo() {
  const shown = await showWindow();
  const { projectStorage, program } = shown;
  await projectStorage.openLastProject();
  const firstId = program.read().id;
  program.apply(addSwim('b1'));
  await projectStorage.newProject();
  await projectStorage.renameProject(program.read().id, 'Other');
  program.apply(addSwim('o1'));
  const otherId = program.read().id;
  await projectStorage.openProject(firstId);
  chooseInProjectMenu('Open…');
  return { ...shown, firstId, otherId };
}

test('Merge in the menu of a stored project adds its blocks, and it stays as it was', async () => {
  const { program, projectStorage, firstId, otherId } = await showMyProjectsWithTwo();

  fireEvent.click(await screen.findByRole('button', { name: 'More for Other' }));
  // The dialog moves and cuts off what is drawn inside it.
  expect(screen.getByRole('menu').closest('[role="dialog"]')).toBeNull();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Merge into this project' }));

  await waitFor(() => {
    expect(Object.keys(program.read().blocks)).toHaveLength(2);
  });
  expect(program.read().id).toBe(firstId);
  await projectStorage.openProject(otherId);
  expect(Object.keys(program.read().blocks)).toEqual(['o1']);
});

test('opening another stored project just opens it, as the open one keeps its own row', async () => {
  const { program, projectStorage, otherId } = await showMyProjectsWithTwo();

  fireEvent.click(await screen.findByRole('button', { name: 'Open Other' }));

  await waitFor(() => {
    expect(program.read().id).toBe(otherId);
  });
  expect(screen.queryByRole('alertdialog', { name: QUESTION })).toBeNull();
  expect(await projectStorage.listProjects()).toHaveLength(2);
});

test('My Projects marks the open project, which can not be merged into itself', async () => {
  await showMyProjectsWithTwo();

  const [open] = (await screen.findAllByText('Open now')).map((words) => words.closest('li'));

  expect(open?.textContent).toContain('Untitled project');
  expect(screen.queryByRole('button', { name: 'More for Untitled project' })).toBeNull();
});

test('opening the project that is already open does not ask', async () => {
  await showMyProjectsWithTwo();

  fireEvent.click(await screen.findByRole('button', { name: 'Open Untitled project' }));

  await waitFor(() => {
    expect(screen.queryByRole('dialog', { name: 'My Projects' })).toBeNull();
  });
  expect(screen.queryByRole('alertdialog', { name: QUESTION })).toBeNull();
});

test('Merge of a file adds its blocks, and does not add it to My Projects', async () => {
  const { program, projectStorage } = await showMyProjectsWithTwo();
  const saved = await projectStorage.saveToFile('Untitled');
  const file = new File([new Uint8Array(saved.bytes)], 'Mine.rbs');

  fireEvent.change(await screen.findByLabelText('Open a file…'), { target: { files: [file] } });
  await answer('Merge');

  await waitFor(() => {
    expect(Object.keys(program.read().blocks)).toHaveLength(2);
  });
  expect(await projectStorage.listProjects()).toHaveLength(2);
});
