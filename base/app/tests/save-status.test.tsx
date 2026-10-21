// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import type { SaveState } from '../src/index';
import { SaveStatus } from '../src/storage/index';

const findText = makeFindText({}, english);

afterEach(() => {
  cleanup();
});

function showSaveStatus() {
  let tell: (state: SaveState) => void = () => undefined;
  const downloads: string[] = [];
  const appStorage = {
    onSaveState: (listener: (state: SaveState) => void) => {
      tell = listener;
      return () => undefined;
    },
  };
  render(
    <SaveStatus
      appStorage={appStorage}
      findText={findText}
      onDownload={() => downloads.push('project')}
    />,
  );
  function tellState(state: SaveState): void {
    act(() => {
      tell(state);
    });
  }
  return { tell: tellState, downloads };
}

test('the save state reads Saving… while saving, then Saved', () => {
  const { tell } = showSaveStatus();

  tell('saving');
  expect(screen.getByRole('status').textContent).toBe('Saving…');
  tell('saved');

  expect(screen.getByRole('status').textContent).toBe('Saved');
});

test('when the browser is out of space a banner offers a download', () => {
  const { tell, downloads } = showSaveStatus();

  tell('failed');
  fireEvent.click(screen.getByRole('button', { name: 'Download' }));

  expect(screen.getByRole('alert').textContent).toContain('Your browser is out of space.');
  expect(downloads).toEqual(['project']);
});
