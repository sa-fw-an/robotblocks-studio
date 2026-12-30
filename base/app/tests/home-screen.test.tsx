// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { PieceDefinition } from '@rbs/plugin-api';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { addSwim, messagesDelivered } from './test-base';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

afterEach(() => {
  cleanup();
});

// Each test starts at the plain address, so a later visit opens at Home.
beforeEach(() => {
  history.replaceState(null, '', '/');
});

const LATER_VISIT = { isHomeAtStart: true };

function home(): HTMLElement | null {
  return screen.queryByRole('dialog', { name: 'Welcome back' });
}

test('a visit with a start screen still to show opens at the blocks, not Home', async () => {
  await showWindow();

  expect(home()).toBeNull();
});

// Home as a later visit shows it, over a project with a block in it, so there is something to continue.
async function showHomeWithBlocks() {
  const window = await showWindow(LATER_VISIT);
  await act(async () => {
    window.program.apply(addSwim('b1'));
    await messagesDelivered();
  });
  return window;
}

test('a later visit opens at Home, with the open project to continue', async () => {
  await showHomeWithBlocks();

  expect(home()).toBeTruthy();
  const continueCard = screen.getByRole('button', { name: /Continue/ });
  expect(continueCard.textContent).toContain('Untitled project');
});

test('Home takes focus on Continue', async () => {
  const window = await showWindow();
  await act(async () => {
    window.program.apply(addSwim('b1'));
    await messagesDelivered();
  });

  fireEvent.click(screen.getByRole('button', { name: 'Home' }));

  expect(document.activeElement).toBe(screen.getByRole('button', { name: /Continue/ }));
});

test('a blank project shows no Continue, and New project takes focus', async () => {
  await showWindow(LATER_VISIT);

  expect(screen.queryByRole('button', { name: /Continue/ })).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: /New project/ }));
});

test('Continue closes Home and tells the plugins, so a tour can open', async () => {
  const window = await showHomeWithBlocks();
  const heard: string[] = [];
  window.kernel.messages.on('app.homeClosed', () => heard.push('closed'));

  fireEvent.click(screen.getByRole('button', { name: /Continue/ }));

  expect(home()).toBeNull();
  await waitFor(() => {
    expect(heard).toEqual(['closed']);
  });
});

test('Escape closes Home too', async () => {
  await showWindow(LATER_VISIT);

  fireEvent.keyDown(screen.getByRole('button', { name: /New project/ }), { key: 'Escape' });

  expect(home()).toBeNull();
});

test("the toolbar's app icon opens Home again", async () => {
  await showWindow();

  fireEvent.click(screen.getByRole('button', { name: 'Home' }));

  expect(home()).toBeTruthy();
});

test('New project starts a new project and closes Home', async () => {
  const window = await showWindow(LATER_VISIT);
  window.program.apply(addSwim('b1'));
  const firstId = window.projectStorage.currentProject().id;

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /New project/ }));
    await Promise.resolve();
  });

  expect(home()).toBeNull();
  await waitFor(() => {
    expect(window.projectStorage.currentProject().id).not.toBe(firstId);
  });
});

test('New project on a blank project keeps it open and still closes Home', async () => {
  const window = await showWindow(LATER_VISIT);
  const firstId = window.projectStorage.currentProject().id;

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /New project/ }));
    await Promise.resolve();
  });

  expect(home()).toBeNull();
  expect(window.projectStorage.currentProject().id).toBe(firstId);
});

test("a plugin's home tile leaves Home and does what it says", async () => {
  const pressed: string[] = [];
  const net: PieceDefinition = {
    name: 'net',
    space: 'home',
    order: 100,
    label: 'sea.net',
    icon: 'globe',
    act: () => pressed.push('net'),
  };
  await showWindow({ ...LATER_VISIT, contents: { ...SEA_WITH_PIECES, pieces: [net] } });

  fireEvent.click(screen.getByRole('button', { name: 'Net' }));

  expect(home()).toBeNull();
  expect(pressed).toEqual(['net']);
});

test("a plugin's home tile shows its line about it", async () => {
  const net: PieceDefinition = {
    name: 'net',
    space: 'home',
    order: 100,
    label: 'sea.net',
    about: 'sea.crab',
    icon: 'globe',
    act: () => undefined,
  };
  await showWindow({ ...LATER_VISIT, contents: { ...SEA_WITH_PIECES, pieces: [net] } });

  expect(screen.getByRole('button', { name: 'Net Crab' })).toBeTruthy();
});

test('My projects lists the other stored projects, and a card opens one', async () => {
  const window = await showWindow();
  const firstId = window.projectStorage.currentProject().id;
  await act(async () => {
    await window.projectStorage.renameProject(firstId, 'Harbour song');
    await window.projectStorage.newProject();
  });
  fireEvent.click(screen.getByRole('button', { name: 'Home' }));

  fireEvent.click(await screen.findByRole('button', { name: /^Harbour song/ }));

  await waitFor(() => {
    expect(window.projectStorage.currentProject().id).toBe(firstId);
  });
  expect(home()).toBeNull();
});

test('Home shows the notifications itself, as it covers their place under the toolbar', async () => {
  history.replaceState(null, '', '/#project/not-here');
  await showWindow(LATER_VISIT);
  const words = /That project isn't in this browser/;

  expect(
    within(screen.getByRole('dialog', { name: 'Welcome back' })).getByText(words),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Close Home' }));

  expect(screen.getByText(words)).toBeTruthy();
});

test('Home stays, and says why, when the browser is out of space for a new project', async () => {
  const window = await showHomeWithBlocks();
  const full = new DOMException('The disk is full', 'QuotaExceededError');
  vi.spyOn(window.projectStorage, 'newProject').mockRejectedValue(full);

  fireEvent.click(screen.getByRole('button', { name: /New project/ }));

  expect(await screen.findByText(/Your browser is out of space/)).toBeTruthy();
  expect(home()).toBeTruthy();
});

test('in a older browser that cannot stay in place, Back still closes the dialog it leaves', async () => {
  await showWindow();
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy();

  act(() => {
    history.replaceState(null, '', '#home');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
});
