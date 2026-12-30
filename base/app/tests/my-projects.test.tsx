// @vitest-environment happy-dom
import { strToU8, zipSync } from 'fflate';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FileOpener } from '@rbs/plugin-api';
import type { OpenProblem } from '@rbs/program';
import english from '../text/en.json' with { type: 'json' };
import { makeAnnouncer, makeFindText } from '../src/index';
import { makeNotificationStore } from '../src/notifications/notification-store';
import { ProjectRow } from '../src/storage/project-row';
import { MyProjects } from '../src/storage/index';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';
import { makeHugeLookingBackup } from './zip-sizes';

const findText = makeFindText({}, english);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// No plugin adds a file opener unless a test gives one.
async function showMyProjects(openers: FileOpener[] = []) {
  const started = await startStorage();
  await started.storage.openLastProject();
  const reports: OpenProblem[][] = [];
  const announcer = makeAnnouncer();
  const changedSettings: string[] = [];
  const notifications = makeNotificationStore(announcer);
  render(
    <MyProjects
      storage={started.storage}
      findText={findText}
      announcer={announcer}
      onOpened={(problems) => reports.push(problems)}
      mergeSpot={() => ({ x: 900, y: 40 })}
      registry={{ fileOpeners: new Map([['sea', openers]]) }}
      openReport={{ showPluginLines: () => undefined }}
      notifications={notifications}
      userSettings={{
        change: (name) => {
          changedSettings.push(name);
          return Promise.resolve();
        },
      }}
    />,
  );
  await screen.findByText('Untitled project');
  return { ...started, reports, announcer, changedSettings, notifications };
}

test('My Projects lists the stored projects, with Untitled project for an empty title, as the title bar says', async () => {
  await showMyProjects();

  expect(screen.getByRole('region', { name: 'My Projects' })).toBeDefined();
  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
});

test("a long title is cut at its own language's end, whatever the page's language", async () => {
  await showMyProjects();

  expect(screen.getByText('Untitled project').dir).toBe('auto');
});

test('each action button is named with the project it acts on', async () => {
  await showMyProjects();

  expect(screen.getByRole('button', { name: 'Rename Untitled project' })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Rename Untitled project' })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Delete Untitled project' })).toBeDefined();
});

test('New project and Export all show their icons beside their words', async () => {
  await showMyProjects();

  const newProject = screen.getByRole('button', { name: 'New project' });
  const exportAll = screen.getByRole('button', { name: 'Export all' });

  expect(newProject.querySelector('svg.rbs-icon-newFile')).not.toBeNull();
  expect(exportAll.querySelector('svg.rbs-icon-download')).not.toBeNull();
});

test('New project adds a project to the list', async () => {
  const { program } = await showMyProjects();
  program.apply(addSwim('b1'));

  fireEvent.click(screen.getByRole('button', { name: 'New project' }));

  await waitFor(() => {
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});

test('New project says so when the open project can not be saved, and leaves it open', async () => {
  const { database, program, source } = await showMyProjects();
  source.apply(addSwim('b1'));
  await messagesDelivered();
  database.failWith = new DOMException('The disk is full', 'QuotaExceededError');

  fireEvent.click(screen.getByRole('button', { name: 'New project' }));

  expect(await screen.findByText(/Your browser is out of space/)).toBeDefined();
  expect(program.read().blocks.b1).toBeDefined();
});

test('a project is renamed by typing a name and pressing Enter', async () => {
  await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'Rename Untitled project' }));
  const nameBox = screen.getByLabelText('Project name');
  fireEvent.change(nameBox, { target: { value: 'Counting' } });
  fireEvent.submit(nameBox);

  expect(await screen.findByText('Counting')).toBeDefined();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Rename Counting' }));

  fireEvent.click(screen.getByRole('button', { name: 'Rename Counting' }));
  const again = screen.getByLabelText<HTMLInputElement>('Project name');
  expect([again.selectionStart, again.selectionEnd]).toEqual([0, 'Counting'.length]);
});

test('Escape stops renaming without changing the name, and goes no further', async () => {
  await showMyProjects();
  const heard: string[] = [];
  const hearKey = (event: KeyboardEvent) => heard.push(event.key);
  window.addEventListener('keydown', hearKey);

  fireEvent.click(screen.getByRole('button', { name: 'Rename Untitled project' }));
  fireEvent.keyDown(screen.getByLabelText('Project name'), { key: 'Escape' });
  window.removeEventListener('keydown', hearKey);

  expect(heard).toEqual([]);
  expect(screen.queryByLabelText('Project name')).toBeNull();
  expect(screen.getByText('Untitled project')).toBeDefined();
});

test('delete asks first, and Cancel keeps the project', async () => {
  await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'Delete Untitled project' }));
  const question = screen.getByRole('alertdialog', {
    name: 'Untitled project',
    description:
      'Delete this project? For 30 days you can get it back from Recently deleted in My Projects.',
  });
  fireEvent.click(within(question).getByRole('button', { name: 'Cancel' }));

  expect(screen.getAllByRole('listitem')).toHaveLength(1);
});

test('Escape in the delete dialog keeps the project and My Projects open', async () => {
  await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'Delete Untitled project' }));
  fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });

  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
});

test('the delete dialog draws Delete as the destructive answer', async () => {
  await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'Delete Untitled project' }));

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
  const { reports, database, program } = await showOneWithBlocks();
  const { id } = program.read();
  const stored = program.save().replaceAll('sea.swim', 'paint.stamp');
  // Only a project that isn't open has an Open button.
  expect(screen.queryByRole('button', { name: 'Open Untitled project' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'New project' }));
  const open = await screen.findByRole('button', { name: 'Open Untitled project' });
  await database.write([{ store: 'projects', key: id, value: stored }]);

  fireEvent.click(open);

  await waitFor(() => {
    expect(reports.at(-1)).toEqual([{ kind: 'missingPlugin', block: 'b1', plugin: 'paint' }]);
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

test('the list has the focus after its focused project is deleted', async () => {
  await showMyProjects();

  fireEvent.click(screen.getByRole('button', { name: 'Delete Untitled project' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

  await waitFor(() => {
    expect(document.activeElement?.tagName).toBe('UL');
  });
});

test('Export all says at once when the backup is too big to import again', async () => {
  const { storage } = await showMyProjects();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  vi.spyOn(storage, 'exportAll').mockResolvedValue(makeHugeLookingBackup());

  fireEvent.click(screen.getByRole('button', { name: 'Export all' }));

  expect(await screen.findByText(/This backup is too big to open/)).toBeDefined();
});

test('Import backup tells the running app about the settings it brings', async () => {
  const { changedSettings } = await showMyProjects();
  const bytes = zipSync({ 'settings.json': strToU8('{"app.theme":"dark"}') });
  const backup = new File([new Uint8Array(bytes)], 'backup.zip');

  fireEvent.change(screen.getByLabelText('Import backup…'), { target: { files: [backup] } });

  await waitFor(() => {
    expect(changedSettings).toEqual(['app.theme']);
  });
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

test('a file opened from My Projects goes into the open project, so no second card appears', async () => {
  const { storage } = await showMyProjects();
  await act(() => storage.renameProject(storage.currentProject().id, 'Waves'));
  const sameProject = new File([new Uint8Array(await storage.saveFile())], 'again.rbs');
  await act(() => storage.renameProject(storage.currentProject().id, 'Rain'));

  fireEvent.change(screen.getByLabelText('Open a file…'), { target: { files: [sameProject] } });

  await waitFor(() => {
    expect(storage.currentProject().title).toBe('Waves');
  });
  expect(await storage.listProjects()).toHaveLength(1);
});

async function deleteTheProject(): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: 'Delete Untitled project' }));
  const question = screen.getByRole('alertdialog');
  fireEvent.click(within(question).getByRole('button', { name: 'Delete' }));
  await screen.findByRole('button', { name: 'Restore Untitled project' });
}

// The project gets a block, as one with nothing in it is not worth restoring.
async function showOneWithBlocks() {
  const shown = await showMyProjects();
  shown.program.apply(addSwim('b1'));
  await messagesDelivered();
  await shown.storage.flush();
  return shown;
}

test('a deleted project waits in Recently deleted, and Restore puts it back in the list', async () => {
  const { program, storage, announcer } = await showOneWithBlocks();
  const { id } = program.read();
  await deleteTheProject();
  expect(announcer.read().polite).toBe('Untitled project is now in Recently deleted.');

  fireEvent.click(screen.getByText('Recently deleted'));
  fireEvent.click(screen.getByRole('button', { name: 'Restore Untitled project' }));

  expect(await screen.findByText('Nothing is waiting here.')).toBeDefined();
  expect((await storage.listProjects()).map((project) => project.id)).toContain(id);
  await waitFor(() => {
    expect(document.activeElement).toBe(screen.getByText('Recently deleted'));
  });
});

test('Delete forever asks first, then the project is gone for good', async () => {
  const { program, storage } = await showOneWithBlocks();
  const { id } = program.read();
  await deleteTheProject();

  fireEvent.click(screen.getByRole('button', { name: 'Delete forever Untitled project' }));
  const question = screen.getByRole('alertdialog');
  expect(await storage.listDeletedProjects()).toHaveLength(1);
  fireEvent.click(within(question).getByRole('button', { name: 'Delete forever' }));

  await waitFor(async () => {
    expect(await storage.listDeletedProjects()).toEqual([]);
  });
  expect(await storage.readStoredProject(id)).toBeUndefined();
});

test('with no deleted projects there is no Recently deleted', async () => {
  await showMyProjects();

  expect(screen.queryByText('Recently deleted')).toBeNull();
});

test('Import backup says how many projects came in', async () => {
  const { storage, notifications } = await showMyProjects();
  await act(() => storage.renameProject(storage.currentProject().id, 'Waves'));
  const bytes = await storage.exportAll();
  await act(() => storage.newProject());
  const waves = (await storage.listProjects()).find((project) => project.title === 'Waves');
  await act(() => storage.deleteProject(waves?.id ?? ''));

  const file = new File([new Uint8Array(bytes)], 'backup.zip');
  fireEvent.change(screen.getByLabelText('Import backup…'), { target: { files: [file] } });

  await waitFor(() => {
    expect(notifications.read().map(({ words }) => words)).toEqual([
      'Backup imported. Projects: 1.',
    ]);
  });
});

test.each([
  { modified: '2026-10-22T05:30:00', words: ['22.10.2026, 05:30'] },
  { modified: 'yesterday', words: [] },
])("a row says $modified in the app's language, or nothing", ({ modified, words }) => {
  document.documentElement.lang = 'de';
  const project = { id: 'p1', title: 'Waves', modified, size: 0, plugins: [] };
  const nothing = () => undefined;
  const actions = { onOpen: nothing, onMerge: nothing, onRename: nothing, onDelete: nothing };
  render(<ProjectRow {...actions} project={project} findText={findText} openWords={undefined} />);
  document.documentElement.lang = '';

  const dates = [...document.querySelectorAll('time')];
  expect(dates.map((date) => date.textContent)).toEqual(words);
});
