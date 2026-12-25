// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { showSingAlong } from './show-sing-along';
import { sungNotes } from './sung-notes';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

function litSyllables(): (string | null)[] {
  return [...document.querySelectorAll('.sing-along [data-state="lit"]')].map(
    (syllable) => syllable.textContent,
  );
}

async function waitMilliseconds(milliseconds: number): Promise<void> {
  await act(() => vi.advanceTimersByTimeAsync(milliseconds));
}

test('a project with no words says how to add them, and offers an example song', async () => {
  await showSingAlong(sungNotes('~ ~'));

  expect(screen.getByText('This project has no words to sing yet.')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toBe('No words to sing yet.');
  expect(screen.getByRole('button', { name: 'Add an example song' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Full screen' })).toBeNull();
});

test('the main button counts 3, 2, 1 and then presses Play', async () => {
  const { play } = await showSingAlong(sungNotes('sing with me'));

  press('Sing along');
  expect(screen.getByText('Starts in 3')).toBeTruthy();
  await waitMilliseconds(1000);
  expect(screen.getByText('Starts in 2')).toBeTruthy();
  await waitMilliseconds(1000);
  expect(play).not.toHaveBeenCalled();
  await waitMilliseconds(1000);

  expect(play).toHaveBeenCalledOnce();
});

test('Stop during the count plays nothing', async () => {
  const { play } = await showSingAlong(sungNotes('sing with me'));

  press('Sing along');
  press('Stop');
  await waitMilliseconds(5000);

  expect(play).not.toHaveBeenCalled();
});

test('a program with nothing to start on Play says so', async () => {
  const { play } = await showSingAlong(sungNotes('sing with me'));
  play.mockResolvedValue(false);

  press('Sing along');
  for (let second = 0; second < 3; second++) await waitMilliseconds(1000);

  expect(screen.getByText(/^Nothing starts on Play/)).toBeTruthy();
});

test('each syllable lights up as it is heard, and none once the song ends', async () => {
  const { startRun, hearNote, endRun } = await showSingAlong(sungNotes('sun- ny day'));
  await startRun();

  await hearNote();
  expect(litSyllables()).toEqual(['sun']);
  await hearNote();
  expect(litSyllables()).toEqual(['ny']);

  await endRun();
  expect(litSyllables()).toEqual([]);
});

test('screen readers get the words as plain lines that do not change as the song plays', async () => {
  const { startRun, hearNote } = await showSingAlong(
    sungNotes('Sing with me now. Clap your hands.'),
  );
  const words = screen.getByRole('region', { name: 'Choir' });
  const lines = words.innerHTML;
  expect(words.textContent).toBe('Sing with me now.Clap your hands.');

  await startRun();
  await hearNote();

  expect(screen.getByRole('region', { name: 'Choir' }).innerHTML).toBe(lines);
  expect(document.querySelector('.sing-along-words')?.getAttribute('aria-hidden')).toBe('true');
});

test('the verse list shows only for a song with verses, and picks one', async () => {
  await showSingAlong(sungNotes('red/blue sun/sky'));
  expect(screen.getByRole('region', { name: 'Choir' }).textContent).toBe('red sun');

  fireEvent.click(screen.getByRole('button', { name: 'Verse Verses in turn' }));
  fireEvent.click(screen.getByRole('option', { name: 'Verse 2' }));

  expect(screen.getByRole('region', { name: 'Choir' }).textContent).toBe('blue sky');
});

test('a browser with no full screen still fills the page, says so, and Escape goes back without stopping', async () => {
  const { startRun, stop } = await showSingAlong(sungNotes('sing with me'));
  await startRun();
  Reflect.set(document, 'fullscreenEnabled', false);

  press('Full screen');
  expect(screen.getByText(/^This browser can't use the whole screen/)).toBeTruthy();
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(stop).not.toHaveBeenCalled();
});

test('a song paused in full screen can be stopped there', async () => {
  const { startRun, pauseRun, stop } = await showSingAlong(sungNotes('sing with me'));
  await startRun();
  press('Full screen');

  await pauseRun();
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop' }));

  expect(stop).toHaveBeenCalledOnce();
});
