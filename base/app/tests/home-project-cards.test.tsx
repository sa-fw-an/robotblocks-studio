// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { addSwim, messagesDelivered } from './test-base';
import { showWindow } from './window-setup';

// Brings every card into view.
let comeIntoView: () => void;

beforeEach(() => {
  const watched: (() => void)[] = [];
  comeIntoView = () => {
    act(() => {
      for (const tell of watched) tell();
    });
  };
  class Watch {
    constructor(private tell: (entries: { isIntersecting: boolean }[]) => void) {}
    observe = () => {
      watched.push(() => {
        this.tell([{ isIntersecting: true }]);
      });
    };
    disconnect = () => undefined;
  }
  vi.stubGlobal('IntersectionObserver', Watch);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// A stored project called Harbour song with a block in it, then a new blank one open, then Home.
async function showHomeWithHarbourSong() {
  const window = await showWindow();
  const harbourId = window.projectStorage.currentProject().id;
  await act(async () => {
    window.program.apply(addSwim('b1'));
    await messagesDelivered();
    await window.projectStorage.renameProject(harbourId, 'Harbour song');
    await window.projectStorage.newProject();
  });
  fireEvent.click(screen.getByRole('button', { name: 'Home' }));
  await screen.findByRole('button', { name: /^Harbour song/ });
  return { window, harbourId };
}

async function chooseFromCardMenu(item: string) {
  fireEvent.click(screen.getByRole('button', { name: 'More for Harbour song' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: item }));
}

test("a card with blocks shows a picture of them, not its plugins' icons", async () => {
  await showHomeWithHarbourSong();

  const card = screen.getByRole('button', { name: /^Harbour song/ });
  comeIntoView();

  await waitFor(() => {
    expect(card.querySelector('img')?.getAttribute('src')).toContain('blocks');
  });
});

test('a project with a title is read only once its card comes into view', async () => {
  const { window, harbourId } = await showHomeWithHarbourSong();
  const read = vi.spyOn(window.projectStorage, 'readStoredProject');
  fireEvent.click(screen.getByRole('button', { name: 'Close Home' }));
  fireEvent.click(screen.getByRole('button', { name: 'Home' }));
  await screen.findByRole('button', { name: /^Harbour song/ });
  expect(read).not.toHaveBeenCalledWith(harbourId);

  comeIntoView();

  expect(read).toHaveBeenCalledWith(harbourId);
});

test('a blank project with no title is left out of My projects', async () => {
  const { window } = await showHomeWithHarbourSong();
  const blankId = window.projectStorage.currentProject().id;

  await act(async () => {
    await window.projectStorage.duplicateProject(blankId, '');
  });
  fireEvent.click(screen.getByRole('button', { name: 'Close Home' }));
  fireEvent.click(screen.getByRole('button', { name: 'Home' }));
  await screen.findByRole('button', { name: /^Harbour song/ });

  const home = screen.getByRole('dialog', { name: 'Welcome back' });
  expect(within(home).queryByRole('button', { name: /^Untitled project/ })).toBeNull();
});

test("a card's More menu deletes its project after asking", async () => {
  const { window, harbourId } = await showHomeWithHarbourSong();

  await chooseFromCardMenu('Delete…');
  const question = await screen.findByRole('alertdialog', { name: 'Harbour song' });
  fireEvent.click(within(question).getByRole('button', { name: 'Delete' }));

  await waitFor(() => {
    expect(screen.queryByRole('button', { name: /^Harbour song/ })).toBeNull();
  });
  const ids = (await window.projectStorage.listProjects()).map((project) => project.id);
  expect(ids).not.toContain(harbourId);
});

test("a card's More menu renames its project", async () => {
  await showHomeWithHarbourSong();

  await chooseFromCardMenu('Rename…');
  const dialog = await screen.findByRole('dialog', { name: 'Rename' });
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Project name' }), {
    target: { value: 'Night song' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Rename' }));

  expect(await screen.findByRole('button', { name: /^Night song/ })).toBeTruthy();
  const opener = screen.getByRole('button', { name: 'More for Night song' });
  expect(document.activeElement).toBe(opener);
});

test("a card's More menu duplicates its project as a copy", async () => {
  await showHomeWithHarbourSong();

  await chooseFromCardMenu('Duplicate');

  expect(await screen.findByRole('button', { name: /^Harbour song copy/ })).toBeTruthy();
});

test('My projects is left out while the only project is the one to continue', async () => {
  const window = await showWindow();
  await act(async () => {
    await window.projectStorage.openLastProject();
    window.program.apply(addSwim('b1'));
    await messagesDelivered();
  });

  fireEvent.click(screen.getByRole('button', { name: 'Home' }));
  await act(() => window.projectStorage.listProjects());

  expect(screen.getByRole('button', { name: /Continue/ })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'My Projects' })).toBeNull();
});

test('with no project at all, My projects says where projects will be', async () => {
  await showWindow({ isHomeAtStart: true });

  expect(await screen.findByRole('heading', { name: 'My Projects' })).toBeTruthy();
  expect(screen.getByText('Projects you make are kept here, in this browser.')).toBeTruthy();
});

test('a deleted project can be restored on Home', async () => {
  const { window, harbourId } = await showHomeWithHarbourSong();
  await chooseFromCardMenu('Delete…');
  const question = await screen.findByRole('alertdialog', { name: 'Harbour song' });
  fireEvent.click(within(question).getByRole('button', { name: 'Delete' }));

  fireEvent.click(await screen.findByText('Recently deleted'));
  fireEvent.click(await screen.findByRole('button', { name: 'Restore Harbour song' }));

  await screen.findByRole('button', { name: 'More for Harbour song' });
  const ids = (await window.projectStorage.listProjects()).map((project) => project.id);
  expect(ids).toContain(harbourId);
});
