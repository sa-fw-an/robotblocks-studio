// @vitest-environment happy-dom
import { useContext } from 'react';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { BlocksLinkContext } from '../src/window/rail/blocks-link';
import { CLOSED_SETTING } from '../src/window/palette-bar-shown';
import { fakePhoneScreen } from './window-fakes';
import { showWindow } from './window-setup';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// Stands in for the workspace menu's search.
function SearchButton() {
  const link = useContext(BlocksLinkContext);
  return (
    <button type="button" onClick={link?.openPalettes}>
      {'Search'}
    </button>
  );
}

test("the workspace's search shows the side panel again when it is hidden", async () => {
  const shown = await showWindow({
    workspace: <SearchButton />,
    stored: { [CLOSED_SETTING]: true },
  });

  act(() => {
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  });

  expect(shown.userSettings.read()[CLOSED_SETTING]).toBe(false);
});

test("the workspace's search opens the palette drawer on a phone", async () => {
  fakePhoneScreen();
  await showWindow({ workspace: <SearchButton /> });

  fireEvent.click(screen.getByRole('button', { name: 'Search' }));

  expect(document.querySelector<HTMLElement>('.rbs-window')?.dataset.palettes).toBe('open');
});

test('a plugin that shows a palette opens the drawer over the Blocks tab on a phone', async () => {
  fakePhoneScreen();
  const { toolStore, userSettings } = await showWindow();
  fireEvent.click(screen.getByRole('tab', { name: 'Tools' }));

  act(() => {
    toolStore.showPalette('sea.waves');
  });

  const root = document.querySelector<HTMLElement>('.rbs-window');
  expect([root?.dataset.palettes, root?.dataset.phoneView]).toEqual(['open', 'blocks']);
  expect(userSettings.read()[CLOSED_SETTING]).toBeUndefined();
});
