// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useAppAddress } from '../src/window/use-app-address';
import { addSwim, messagesDelivered } from './test-base';
import { showWindow } from './window-setup';

afterEach(cleanup);

beforeEach(() => {
  history.replaceState(null, '', '/');
});

const LATER_VISIT = { isHomeAtStart: true };

function home(): HTMLElement | null {
  return screen.queryByRole('dialog', { name: 'Welcome back' });
}

function press(name: string | RegExp): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

// What the browser does on Back and Forward: it changes the address, then tells the page.
async function goTo(hash: string): Promise<void> {
  await act(async () => {
    history.replaceState(null, '', `/${hash}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await messagesDelivered();
  });
}

// Two stored projects, each with a block: the second one is open.
async function showTwoProjects() {
  const shown = await showWindow();
  const { program, projectStorage } = shown;
  await act(async () => {
    await projectStorage.openLastProject();
    program.apply(addSwim('b1'));
    await messagesDelivered();
  });
  const first = program.read().id;
  await act(async () => {
    await projectStorage.newProject();
    program.apply(addSwim('b2'));
    await messagesDelivered();
  });
  return { ...shown, first, second: program.read().id };
}

test('a later visit opens at Home, at #home, without a new history entry', async () => {
  const entries = history.length;

  await showWindow(LATER_VISIT);

  expect(home()).toBeTruthy();
  expect(location.hash).toBe('#home');
  expect(history.length).toBe(entries);
});

test('a visit by a link opens at the blocks, and the project takes the entry of the link', async () => {
  const entries = history.length;

  const { program } = await showWindow({ ...LATER_VISIT, isLinkVisit: true });

  expect(home()).toBeNull();
  expect(location.hash).toBe(`#project/${program.read().id}`);
  expect(history.length).toBe(entries);
});

test('closing Home adds the project after it, so Back finds Home', async () => {
  const { program } = await showWindow(LATER_VISIT);
  const entries = history.length;

  press('Close Home');

  expect(home()).toBeNull();
  expect(location.hash).toBe(`#project/${program.read().id}`);
  expect(history.length).toBe(entries + 1);
});

test('going Back to #home shows Home and stops the run', async () => {
  const { engine } = await showWindow();
  const stop = vi.spyOn(engine, 'stop');

  await goTo('#home');

  expect(home()).toBeTruthy();
  expect(stop).toHaveBeenCalled();
});

test('opening another project from the blocks gives it an address of its own', async () => {
  const { first, second } = await showTwoProjects();

  expect(first).not.toBe(second);
  expect(location.hash).toBe(`#project/${second}`);
});

test('going Back to a project opens it, with the work of the one left saved', async () => {
  const { program, projectStorage, first, second } = await showTwoProjects();

  await goTo(`#project/${first}`);

  await waitFor(() => {
    expect(program.read().id).toBe(first);
  });
  expect(location.hash).toBe(`#project/${first}`);
  expect((await projectStorage.readStoredProject(second))?.stacks).toHaveLength(1);
});

test('going Back twice quickly ends at the last address asked for', async () => {
  const { program, first, second } = await showTwoProjects();

  await act(async () => {
    history.replaceState(null, '', `/#project/${first}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    history.replaceState(null, '', `/#project/${second}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await messagesDelivered();
  });

  await waitFor(() => {
    expect(program.read().id).toBe(second);
  });
  expect(location.hash).toBe(`#project/${second}`);
});

test('going Back to a project that was deleted shows Home', async () => {
  await showTwoProjects();

  await goTo('#project/gone');

  await waitFor(() => {
    expect(home()).toBeTruthy();
  });
  expect(location.hash).toBe('#home');
});

test('a bookmark of a project that is not in this browser opens Home and says so', async () => {
  history.replaceState(null, '', '/#project/gone');

  await showWindow(LATER_VISIT);

  expect(home()).toBeTruthy();
  expect(screen.getByText(/That project isn't in this browser/)).toBeTruthy();
});

test('Examples has its own address over Home', async () => {
  await showWindow(LATER_VISIT);

  // The empty workspace under Home has an Examples button too.
  const homeScreen = within(screen.getByRole('dialog', { name: 'Welcome back' }));
  fireEvent.click(homeScreen.getByRole('button', { name: /^Examples/ }));

  expect(screen.getByRole('dialog', { name: 'Examples' })).toBeTruthy();
  expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
  expect(location.hash).toBe('#examples');
});

test('a skip link moves focus and leaves the address alone', async () => {
  await showWindow();
  const { hash } = location;

  fireEvent.click(screen.getByText('Skip to blocks'));

  expect(document.activeElement?.id).toBe('rbs-workspace');
  expect(location.hash).toBe(hash);
});

test("a plugin's own address is left as it is, with the blocks under it", async () => {
  history.replaceState(null, '', '/#planet');

  await showWindow(LATER_VISIT);

  expect(home()).toBeNull();
  expect(location.hash).toBe('#planet');
});

test("a project opened from a plugin's page gets its address after the page, so Back finds the page", async () => {
  const { program, projectStorage } = await showWindow();
  await act(() => projectStorage.openLastProject());
  history.replaceState(null, '', '/#planet');
  const entries = history.length;

  await act(() => projectStorage.openProject(program.read().id));

  expect(location.hash).toBe(`#project/${program.read().id}`);
  expect(history.length).toBe(entries + 1);
});

test('answering the first-visit picker puts Home under the first project', async () => {
  const { project } = await showWindow();
  cleanup();
  const nothing = () => undefined;
  const parts = {
    project,
    isLinkVisit: false,
    openStored: () => Promise.resolve(true),
    tellMissing: nothing,
    onCovered: nothing,
    onUncovered: nothing,
  };
  const { rerender, result } = renderHook(useAppAddress, {
    initialProps: { ...parts, isHomeAtStart: false },
  });
  const entries = history.length;

  rerender({ ...parts, isHomeAtStart: true });

  expect(result.current.screen).toBe('project');
  expect(location.hash).toBe(`#project/${project.read().id}`);
  expect(history.length).toBe(entries + 1);
});

test('going Back to a new project left with only its first blocks shows Home, with no card for it', async () => {
  const firstBlocks = {
    stacks: [{ top: 'f1', x: 24, y: 24 }],
    blocks: { f1: { name: 'sea.start' } },
  };
  const { program, projectStorage } = await showWindow({ firstBlocks: () => firstBlocks });
  await act(async () => {
    await projectStorage.openLastProject();
    program.apply(addSwim('b1'));
    await messagesDelivered();
  });
  const changed = program.read().id;
  await act(() => projectStorage.newProject());
  const untouched = program.read().id;
  await act(async () => {
    await projectStorage.openProject(changed);
  });

  await goTo(`#project/${untouched}`);

  await waitFor(() => {
    expect(home()).toBeTruthy();
  });
  expect(location.hash).toBe('#home');
  expect((await projectStorage.listProjects()).map(({ id }) => id)).toEqual([changed]);
});
