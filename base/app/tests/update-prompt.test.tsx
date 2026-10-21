// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { UpdatePrompt } from '../src/storage/index';
import type { UpdatePromptProps } from '../src/storage/index';

const findText = makeFindText({}, english);
const READY = "A new version is ready. Reload when you're done?";

afterEach(() => {
  cleanup();
});

function showPrompt(props: Partial<UpdatePromptProps>) {
  const reloads: string[] = [];
  const allProps: UpdatePromptProps = {
    isUpdateReady: false,
    isFileMissing: false,
    isRunning: false,
    findText,
    onReload: () => reloads.push('reload'),
    ...props,
  };
  const { rerender } = render(<UpdatePrompt {...allProps} />);
  return {
    reloads,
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

test('An old tab that needs a deleted plugin file shows "Update ready — reload" instead of crashing', () => {
  showPrompt({ isFileMissing: true });

  expect(screen.getByText('Update ready — reload')).toBeDefined();
});
