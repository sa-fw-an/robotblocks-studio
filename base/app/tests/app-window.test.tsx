// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { addSwim, messagesDelivered, SEA_CONTENTS } from './test-base';
import { showWindow } from './window-setup';
import { addStart, BROKEN_PIECE, SEA_WITH_PIECES } from './sea-pieces';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function textsIn(name: string): string[] {
  const space = screen.getByLabelText(name);
  return [...space.querySelectorAll('.rbs-space-item')].map((item) => item.textContent);
}

test('the editor fills the side panel and the workspace', async () => {
  await showWindow();

  expect(
    within(screen.getByRole('region', { name: 'Side panel' })).getByText('palettes'),
  ).toBeTruthy();
  expect(
    within(screen.getByRole('main', { name: 'Workspace' })).getByText('workspace'),
  ).toBeTruthy();
});

test('"A test plugin adds a toolbar button, a status item and a stage": all appear', async () => {
  await showWindow();

  expect(within(screen.getByRole('banner')).getByText('boat')).toBeTruthy();
  expect(within(screen.getByRole('banner')).getByText('harbour')).toBeTruthy();
  expect(within(screen.getByRole('contentinfo')).getByText('tide')).toBeTruthy();
  expect(within(screen.getByRole('region', { name: 'Stage' })).getByText('waves')).toBeTruthy();
});

test('pieces sit between the base items by their order numbers', async () => {
  await showWindow();

  const endTexts = textsIn('Toolbar').slice(-4);
  expect(endTexts[0]).toBe('boat');
  expect(endTexts[2]).toBe('harbour');
});

test('"All nine spaces exist and collapse when empty": no stage card and no panels without pieces', async () => {
  await showWindow({ contents: { ...SEA_CONTENTS, colors: {} } });

  expect(screen.queryByRole('region', { name: 'Stage' })).toBeNull();
  expect(screen.queryByRole('complementary')).toBeNull();
  expect(screen.queryByText('Skip to stage')).toBeNull();
});

test('a piece that throws becomes a "!" and the rest of the window still draws', async () => {
  // React reports the caught error; this test expects it.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);

  await showWindow({
    contents: { ...SEA_WITH_PIECES, pieces: [...(SEA_WITH_PIECES.pieces ?? []), BROKEN_PIECE] },
  });

  expect(screen.getByRole('img', { name: 'This part stopped working' })).toBeTruthy();
  expect(screen.getByText('tide')).toBeTruthy();
});

test('the status bar shows the save state, the run status and the seed of the last run', async () => {
  const { sendSaveState, project } = await showWindow();
  const statusBar = screen.getByRole('contentinfo');
  project.apply(addStart('b1'));

  act(() => {
    sendSaveState('saving');
  });
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));

  expect(await within(statusBar).findByText('Running')).toBeTruthy();
  expect(within(statusBar).getByText('Saving…')).toBeTruthy();
  expect(within(statusBar).getByText(/^Seed \d+$/)).toBeTruthy();
});

test("the status bar shows the editor's problem in a hidden block", async () => {
  await showWindow();

  const statusBar = screen.getByRole('contentinfo');

  expect(within(statusBar).getByText('Problem in swim — Show me')).toBeTruthy();
});

test('Undo is greyed until there is an edit step, then walks it back', async () => {
  const { project } = await showWindow();
  const undo = screen.getByRole('button', { name: 'Undo' });
  expect(undo).toHaveProperty('disabled', true);

  await act(async () => {
    project.apply(addSwim('b1'));
    await messagesDelivered();
  });
  fireEvent.click(undo);
  await act(messagesDelivered);

  expect(project.read().stacks).toEqual([]);
  expect(screen.getByRole('button', { name: 'Redo' })).toHaveProperty('disabled', false);
});

test('the project title shows, or "Untitled project" when it has none, with the save state under it', async () => {
  await showWindow({ contents: SEA_WITH_PIECES });

  const toolbar = screen.getByRole('banner', { name: 'Toolbar' });
  expect(within(toolbar).getByText('Untitled project')).toBeTruthy();
  expect(within(toolbar).getByText('Saved')).toBeTruthy();
});
