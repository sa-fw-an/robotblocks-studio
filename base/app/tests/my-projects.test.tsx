// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { FileOpener } from '@rbs/plugin-api';
import type { OpenProblem } from '@rbs/program';
import english from '../text/en.json' with { type: 'json' };
import { makeAnnouncer, makeFindText } from '../src/index';
import { MyProjects } from '../src/storage/index';
import { startStorage } from './storage-base';
import { makeHugeLookingBackup } from './zip-sizes';

const findText = makeFindText({}, english);

afterEach(() => {
  cleanup();
});

// No plugin adds a file opener unless a test gives one.
async function showMyProjects(openers: FileOpener[] = []) {
  const started = await startStorage();
  await started.storage.openLastProject();
  const reports: OpenProblem[][] = [];
  const announcer = makeAnnouncer();
  render(
    <MyProjects
      storage={started.storage}
      findText={findText}
      announcer={announcer}
      onOpened={(problems) => reports.push(problems)}
      mergeSpot={() => ({ x: 900, y: 40 })}
      registry={{ fileOpeners: new Map([['sea', openers]]) }}
      openReport={{ showPluginLines: () => undefined }}
    />,
  );
  await screen.findByText('Untitled');
  return { ...started, reports, announcer };
}

test('My Projects lists the stored projects, with Untitled for an empty title', async () => {
  await showMyProjects();

  expect(screen.getByRole('region', { name: 'My Projects' })).toBeDefined();
  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
});

test('each action button is named with the project it acts on', async () => {
  await showMyProjects();

  expect(screen.getByRole('button', { name: 'Open Untitled' })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Rename Untitled' })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Delete Untitled' })).toBeDefined();
});

test('New project and Export all show their icons beside their words', async () => {
  await showMyProjects();

  const newProject = screen.getByRole('button', { name: 'New project' });
  const exportAll = screen.getByRole('button', { name: 'Export all' });

  expect(newProject.querySelector('svg.rbs-icon-newFile')).not.toBeNull();
  expect(exportAll.querySelector('svg.rbs-icon-download')).not.toBeNull();
});

test('New project adds a project to the list', async () => {
  await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'New project' }));

  await waitFor(() => {
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});

test('a project is renamed by typing a name and pressing Enter', async () => {
  await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'Rename Untitled' }));
  const nameBox = screen.getByLabelText('Project name');
  fireEvent.change(nameBox, { target: { value: 'Counting' } });
  fireEvent.submit(nameBox);

  expect(await screen.findByText('Counting')).toBeDefined();
});

test('Escape stops renaming without changing the name', async () => {
  await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'Rename Untitled' }));
  fireEvent.keyDown(screen.getByLabelText('Project name'), { key: 'Escape' });

  expect(screen.queryByLabelText('Project name')).toBeNull();
  expect(screen.getByText('Untitled')).toBeDefined();
});

test('delete asks first, and Cancel keeps the project', async () => {
  await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'Delete Untitled' }));
  const question = screen.getByRole('alertdialog', {
    name: 'Untitled',
    description: "Delete this project? This can't be undone.",
  });
  fireEvent.click(within(question).getByRole('button', { name: 'Cancel' }));

  expect(screen.getAllByRole('listitem')).toHaveLength(1);
});

test('Escape in the delete dialog keeps the project and My Projects open', async () => {
  await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'Delete Untitled' }));
  fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });

  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
});

test('the delete dialog draws Delete as the destructive answer', async () => {
  await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'Delete Untitled' }));

  const question = screen.getByRole('alertdialog');
  expect(within(question).getByRole('button', { name: 'Delete' }).className).toBe('is-destructive');
});

test('New project counts as opening a project, so whoever showed My Projects can close it', async () => {
  const { reports } = await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'New project' }));

  await waitFor(() => {
    expect(reports).toEqual([[]]);
  });
});

test('opening a project passes on what the open check found', async () => {
  const { reports } = await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'Open Untitled' }));

  await waitFor(() => {
    expect(reports).toEqual([[]]);
  });
});

test('a file that is not a project shows a plain message', async () => {
  await showMyProjects();
  const notAProject = new File([new Uint8Array([0xff, 0xfe])], 'photo.rbs');

  fireEvent.change(screen.getByLabelText('Open a file…'), { target: { files: [notAProject] } });

  expect(await screen.findByText("This isn't a RobotBlocks project.")).toBeDefined();
});

test('a file problem is said through the one announcer, with no live region of its own', async () => {
  const { announcer } = await showMyProjects();
  const notAProject = new File([new Uint8Array([0xff, 0xfe])], 'photo.rbs');

  fireEvent.change(screen.getByLabelText('Open a file…'), { target: { files: [notAProject] } });

  await waitFor(() => {
    expect(announcer.read().assertive).toBe("This isn't a RobotBlocks project.");
  });
  expect(screen.queryByRole('alert')).toBeNull();
});

test('a backup that is too big shows a plain message', async () => {
  await showMyProjects();
  // Copied, since a File wants bytes on a plain ArrayBuffer.
  const backup = new File([new Uint8Array(makeHugeLookingBackup())], 'backup.zip');

  fireEvent.change(screen.getByLabelText('Import backup…'), { target: { files: [backup] } });

  expect(await screen.findByText(/This backup is too big to open/)).toBeDefined();
});

const WAVE_OPENER: FileOpener = {
  extensions: ['.wave'],
  open: () => Promise.resolve({ kind: 'handled' }),
};

test("Open a file… accepts our project files and every file opener's endings", async () => {
  await showMyProjects([WAVE_OPENER]);

  const picker = screen.getByLabelText('Open a file…');

  expect(picker.getAttribute('accept')).toBe('.rbs,.json,.wave');
});

test('a file a plugin shows itself counts as opened, so whoever showed My Projects can close it', async () => {
  const { reports } = await showMyProjects([WAVE_OPENER]);
  const wave = new File([new Uint8Array([1])], 'big.wave');

  fireEvent.change(screen.getByLabelText('Open a file…'), { target: { files: [wave] } });

  await waitFor(() => {
    expect(reports).toEqual([[]]);
  });
});

test('a file already in My Projects asks in a dialog, and Escape keeps both', async () => {
  const { storage } = await showMyProjects();
  const sameProject = new File([new Uint8Array(await storage.saveFile())], 'again.rbs');

  fireEvent.change(screen.getByLabelText('Open a file…'), { target: { files: [sameProject] } });
  const question = await screen.findByRole('alertdialog', {
    name: 'This project is already in My Projects:',
  });
  fireEvent.keyDown(question, { key: 'Escape' });

  await waitFor(() => {
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});
