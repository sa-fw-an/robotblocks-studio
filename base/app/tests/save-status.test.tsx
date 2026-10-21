// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import type { Loudness, SaveState } from '../src/index';
import { SaveStatus } from '../src/storage/index';

const findText = makeFindText({}, english);
const FULL = "We couldn't save. Your browser is out of space. Download your project now.";

afterEach(() => {
  cleanup();
});

function showSaveStatus() {
  let tell: (state: SaveState) => void = () => undefined;
  const downloads: string[] = [];
  const heard: { words: string; loudness: Loudness | undefined }[] = [];
  const appStorage = {
    onSaveState: (listener: (state: SaveState) => void) => {
      tell = listener;
      return () => undefined;
    },
  };
  const announcer = {
    announce: (words: string, loudness?: Loudness) => heard.push({ words, loudness }),
  };
  render(
    <SaveStatus
      appStorage={appStorage}
      findText={findText}
      announcer={announcer}
      onDownload={() => downloads.push('project')}
    />,
  );
  function tellState(state: SaveState): void {
    act(() => {
      tell(state);
    });
  }
  return { tell: tellState, downloads, heard };
}

test('the save state reads Saving… while saving, then Saved', () => {
  const { tell } = showSaveStatus();

  tell('saving');
  expect(screen.getByText('Saving…')).toBeDefined();
  tell('saved');

  expect(screen.getByText('Saved')).toBeDefined();
});

test('saving and saved are shown, not announced, and add no live region', () => {
  const { tell, heard } = showSaveStatus();

  tell('saving');
  tell('saved');

  expect(heard).toEqual([]);
  expect(screen.queryByRole('status')).toBeNull();
});

test('when the browser is out of space a banner offers a download', () => {
  const { tell, downloads } = showSaveStatus();

  tell('failed');
  fireEvent.click(screen.getByRole('button', { name: 'Download' }));

  expect(screen.getByText(FULL)).toBeDefined();
  expect(downloads).toEqual(['project']);
});

test('a failed save is announced out loud once, until a save works again', () => {
  const { tell, heard } = showSaveStatus();

  tell('failed');
  tell('saving');
  tell('failed');
  tell('saved');
  tell('failed');

  expect(heard).toEqual([
    { words: FULL, loudness: 'assertive' },
    { words: FULL, loudness: 'assertive' },
  ]);
  expect(screen.queryByRole('alert')).toBeNull();
});
