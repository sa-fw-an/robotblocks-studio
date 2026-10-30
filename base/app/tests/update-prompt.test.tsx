// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { UpdatePrompt } from '../src/storage/index';
import type { UpdatePromptProps } from '../src/storage/index';

const findText = makeFindText({}, english);
const READY = "A new version is ready. Reload when you're done?";
const NEEDED = 'A file this version needs is gone. Reload to get the new version.';

afterEach(() => {
  cleanup();
});

function showPrompt(props: Partial<UpdatePromptProps>) {
  const reloads: string[] = [];
  const heard: string[] = [];
  const allProps: UpdatePromptProps = {
    isUpdateReady: false,
    isFileMissing: false,
    isRunning: false,
    findText,
    announcer: { announce: (words) => heard.push(words) },
    onReload: () => reloads.push('reload'),
    ...props,
  };
  const { rerender } = render(<UpdatePrompt {...allProps} />);
  return {
    reloads,
    heard,
    rerender: (more: Partial<UpdatePromptProps>) => {
      rerender(<UpdatePrompt {...allProps} {...more} />);
    },
  };
}

test('A new deploy shows the reload prompt; nothing reloads by itself; Reload asks to reload', () => {
  const { reloads } = showPrompt({ isUpdateReady: true });

  expect(screen.getByText(READY)).toBeDefined();
  expect(reloads).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

  expect(reloads).toEqual(['reload']);
});

test('while a program runs, the prompt waits until Stop', () => {
  const { rerender } = showPrompt({ isUpdateReady: true, isRunning: true });
  expect(screen.queryByText(READY)).toBeNull();

  rerender({ isRunning: false });

  expect(screen.getByText(READY)).toBeDefined();
});

test('Later closes the prompt and nothing changes', () => {
  const { reloads } = showPrompt({ isUpdateReady: true });

  fireEvent.click(screen.getByRole('button', { name: 'Later' }));

  expect(screen.queryByText(READY)).toBeNull();
  expect(reloads).toEqual([]);
});

test('An old tab that needs a deleted plugin file asks to reload instead of crashing', () => {
  showPrompt({ isFileMissing: true });

  expect(screen.getByText(NEEDED)).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Later' })).toBeNull();
});

test('the update prompt is a dialog with a title, Reload and Later, and Escape means Later', () => {
  const { reloads } = showPrompt({ isUpdateReady: true });

  const dialog = screen.getByRole('alertdialog', { name: 'Update ready', description: READY });
  expect(within(dialog).getByRole('button', { name: 'Reload' })).toBeDefined();
  fireEvent.keyDown(dialog, { key: 'Escape' });

  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(reloads).toEqual([]);
});

test('the prompt is heard once through the one announcer, with no live region of its own', () => {
  const { heard, rerender } = showPrompt({ isUpdateReady: true });

  rerender({ findText: makeFindText({ storage: { updateReady: 'Ready!' } }, english) });

  expect(heard).toEqual([READY]);
  expect(screen.queryByRole('status')).toBeNull();
});
