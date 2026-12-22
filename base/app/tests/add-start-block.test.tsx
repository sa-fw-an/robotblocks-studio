// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { findAddStartBlock } from '../src/editor/add-start-block';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';
import { addStart } from './sea-pieces';
import { addSwim, messagesDelivered } from './test-base';
import { fakePhoneScreen } from './window-fakes';
import { showWindow } from './window-setup';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const HINT = 'Play needs a Start block.';

function phoneView(): string | undefined {
  return document.querySelector<HTMLElement>('.rbs-window')?.dataset.phoneView;
}

async function pressPlay(): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await Promise.resolve();
  });
}

test('the editor adds one Start block that one Undo takes away', async () => {
  const { editor, source } = await mountEditor(makeToyProject({}, []));

  act(() => {
    findAddStartBlock(editor)?.();
  });

  const { stacks, blocks } = source.read();
  expect(stacks.map(({ top }) => blocks[top]?.name)).toEqual(['toy.start']);
  act(() => {
    source.undo();
  });
  expect(source.read().stacks).toEqual([]);
});

test('Play with no Start block offers one; adding it takes the message away and focuses Play', async () => {
  const added = { count: 0 };
  const { program } = await showWindow({
    addStartBlock: () => {
      added.count += 1;
      program.apply(addStart('b1'));
    },
  });
  await pressPlay();
  expect(screen.getByText(HINT)).toBeTruthy();

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Add a Start block' }));
    await messagesDelivered();
  });

  expect(added.count).toBe(1);
  expect(screen.queryByText(HINT)).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Play' }));
});

test('the message stays while other blocks are added', async () => {
  const { program } = await showWindow({ addStartBlock: () => undefined });
  await pressPlay();

  await act(async () => {
    program.apply(addSwim('b1'));
    await messagesDelivered();
  });

  expect(screen.getByText(HINT)).toBeTruthy();
});

test('with no plugin that has a Start block, the message has no button', async () => {
  await showWindow();

  await pressPlay();

  expect(screen.getByText(HINT)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Add a Start block' })).toBeNull();
});

test('on a phone, adding the Start block shows the Blocks tab', async () => {
  fakePhoneScreen();
  await showWindow({ addStartBlock: () => undefined });
  fireEvent.click(screen.getByRole('tab', { name: 'Tools' }));
  await pressPlay();

  fireEvent.click(screen.getByRole('button', { name: 'Add a Start block' }));

  expect(phoneView()).toBe('blocks');
});
