// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { showWindow } from './window-setup';
import { addStart } from './sea-pieces';
import { fakePhoneScreen } from './window-fakes';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function windowRoot(): HTMLElement {
  const root = document.querySelector<HTMLElement>('.rbs-window');
  if (root === null) throw new Error('The window is not drawn');
  return root;
}

test("a plugin's api.tools.showBlock asks the editor to show that block", async () => {
  const shown = await showWindow();
  shown.program.apply(addStart('b1'));

  act(() => {
    shown.kernel.apiFor('sea').tools.showBlock('b1');
  });

  expect(shown.shownBlocks).toEqual(['b1']);
});

test.each(['gone', 'toString'])(
  'showing %s, a block not in the project, does nothing',
  async (id) => {
    const shown = await showWindow();

    act(() => {
      shown.kernel.apiFor('sea').tools.showBlock(id);
    });

    expect(shown.shownBlocks).toEqual([]);
  },
);

test('on a phone, showing a block switches to the Blocks tab first', async () => {
  fakePhoneScreen();
  const shown = await showWindow();
  shown.program.apply(addStart('b1'));
  fireEvent.click(screen.getByRole('tab', { name: 'Tools' }));

  act(() => {
    shown.kernel.apiFor('sea').tools.showBlock('b1');
  });

  expect(windowRoot().dataset.phoneView).toBe('blocks');
  expect(shown.shownBlocks).toEqual(['b1']);
});
