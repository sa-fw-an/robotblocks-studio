// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(cleanup);

// start → [a1, a2]
const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
    a2: { name: 'toy.say', slots: { words: 'hi' } },
  },
  [{ top: 'go', x: 0, y: 0 }],
);

async function mountWithFocusOn(name: string): Promise<MountedEditor> {
  const mounted = await mountEditor(project);
  act(() => {
    findBlock(name).focus();
  });
  return mounted;
}

// Announcements and pastes arrive a moment after the key.
async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function blockNames(mounted: MountedEditor): string[] {
  return Object.values(mounted.source.read().blocks).map((block) => block.name);
}

test('? on a focused block opens its help, which takes focus', async () => {
  await mountWithFocusOn('say hi');

  await userEvent.setup().keyboard('?');

  const help = screen.getByRole('dialog', { name: 'Help' });
  expect(help.textContent).toContain('Says words.');
  expect(help.contains(document.activeElement)).toBe(true);
});

test('Escape closes the help, is marked as used, and focus goes back to the block', async () => {
  await mountWithFocusOn('say hi');
  await userEvent.setup().keyboard('?');

  const wasLeftForOthers = fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

  expect(wasLeftForOthers).toBe(false);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(findBlock('say hi'));
});

test('Ctrl X cuts the block and the blocks below it, as one edit step, and says so', async () => {
  const mounted = await mountWithFocusOn('step 1');

  await userEvent.setup().keyboard('{Control>}x{/Control}');
  await settle();

  expect(blockNames(mounted)).toEqual(['toy.start']);
  expect(mounted.announcer.read().polite).toBe('Cut step 1');
  expect(document.activeElement).toBe(findBlock('start'));
  mounted.source.undo();
  expect(blockNames(mounted)).toHaveLength(3);
});

test('what Ctrl X cut comes back with Ctrl V', async () => {
  const mounted = await mountWithFocusOn('step 1');
  const user = userEvent.setup();

  await user.keyboard('{Control>}x{/Control}');
  await user.keyboard('{Control>}v{/Control}');
  await settle();

  expect(blockNames(mounted).sort()).toEqual(['toy.say', 'toy.start', 'toy.step']);
});

test('Ctrl D duplicates the block and goes straight into move mode; Enter drops the copy', async () => {
  const mounted = await mountWithFocusOn('say hi');
  const user = userEvent.setup();

  await user.keyboard('{Control>}d{/Control}');
  await settle();
  expect(mounted.announcer.read().polite).toMatch(/^Moving say hi\./);
  await user.keyboard('{Enter}');

  expect(blockNames(mounted).filter((name) => name === 'toy.say')).toHaveLength(2);
  expect(mounted.source.read().stacks).toHaveLength(1);
});

test('U on a slot pulls its value out as a value block and picks that up in move mode', async () => {
  const mounted = await mountEditor(project);
  act(() => {
    screen.getByRole('button', { name: 'far: 1' }).focus();
  });

  await userEvent.setup().keyboard('u');
  await settle();

  expect(blockNames(mounted)).toContain('toy.number');
  expect(mounted.source.read().blocks.a1?.slots?.far).toBeNull();
  expect(mounted.announcer.read().polite).toMatch(/^Pulled out far: 1\. Moving number 1\./);
});

test('U on a slot whose value no block can hold says so and changes nothing', async () => {
  const mounted = await mountEditor(project);
  act(() => {
    screen.getByRole('button', { name: 'words: hi' }).focus();
  });

  await userEvent.setup().keyboard('u');
  await settle();

  expect(mounted.source.canUndo()).toBe(false);
  expect(mounted.announcer.read().polite).toBe("words: hi can't be pulled out");
});

test('Shift Enter picks up just this block: the blocks below stay where they are', async () => {
  const mounted = await mountWithFocusOn('step 1');
  const user = userEvent.setup();

  await user.keyboard('{Shift>}{Enter}{/Shift}');
  await settle();
  expect(mounted.announcer.read().polite).toMatch(/^Moving step 1\./);
  await user.keyboard('{ArrowDown}{Enter}');

  const blocks = mounted.source.read().blocks;
  expect(blocks.go?.inside?.do).toBe('a2');
  expect(blocks.a1?.next).toBeUndefined();
  expect(blocks.a2?.next).toBe('a1');
});

test('Shift Enter on a slot opens its picker, as Enter does', async () => {
  await mountEditor(project);
  act(() => {
    screen.getByRole('button', { name: /^far: 1/ }).focus();
  });

  await userEvent.setup().keyboard('{Shift>}{Enter}{/Shift}');

  expect(screen.getByRole('dialog', { name: 'far' })).toBeTruthy();
});

test.each([
  ['with Caps Lock on', 'C', 'V'],
  ['on an Arabic keyboard', 'ؤ', 'ر'],
])('Ctrl C and Ctrl V copy and paste the focused block %s', async (_name, copyKey, pasteKey) => {
  const mounted = await mountWithFocusOn('say hi');

  fireEvent.keyDown(findBlock('say hi'), { key: copyKey, code: 'KeyC', ctrlKey: true });
  await settle();
  fireEvent.keyDown(findBlock('say hi'), { key: pasteKey, code: 'KeyV', ctrlKey: true });

  await waitFor(() => {
    expect(blockNames(mounted).filter((name) => name === 'toy.say')).toHaveLength(2);
  });
});

test('Ctrl X cuts and Ctrl A selects all on an Arabic keyboard', async () => {
  const mounted = await mountWithFocusOn('say hi');

  fireEvent.keyDown(findBlock('say hi'), { key: 'ء', code: 'KeyX', ctrlKey: true });
  await settle();
  expect(blockNames(mounted)).not.toContain('toy.say');
  fireEvent.keyDown(findBlock('start'), { key: 'ش', code: 'KeyA', ctrlKey: true });

  expect(mounted.editor.view.getState().selection).toEqual(['go']);
});
