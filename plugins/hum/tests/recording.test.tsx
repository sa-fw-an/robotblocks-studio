// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { TUNE_NOTES, quiet, sing } from './made-up-voice';
import { press, record, showHum, shownNotes } from './show-hum';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const TUNE_WORDS = ['C 4', 'C 4', 'G 4', 'G 4', 'A 4', 'A 4', 'G 4'];

function status(): string | null {
  return screen.getByRole('status').textContent;
}

test('humming a tune and pressing Stop shows its notes, lets go of the microphone, and keeps them', async () => {
  const hum = await showHum();

  await record(hum, sing(TUNE_NOTES));

  expect(shownNotes()).toEqual(TUNE_WORDS);
  expect(status()).toBe('7 notes.');
  expect(hum.record.letGo).toBe(1);
  expect(hum.record.kept).toHaveLength(1);
  cleanup();
  await showHum(hum.record.kept[0]);
  expect(shownNotes()).toEqual(TUNE_WORDS);
});

test('while it listens it shows the note heard now, and a light for each beat of the bar', async () => {
  const hum = await showHum();
  press('Record');
  await hum.allow();

  hum.hear(sing([{ key: 52, gap: 0 }]));

  expect(screen.getByText('E 4')).toBeTruthy();
  expect(document.querySelectorAll('.hum-light')).toHaveLength(3);
  expect(screen.getByText('0:00 / 3:00')).toBeTruthy();
});

test('Record stops the program, which the microphone would hear', async () => {
  const hum = await showHum();

  press('Record');

  expect(hum.record.runsStopped).toBe(1);
});

test.each([
  ['refused', 'The microphone is not allowed.'],
  ['missing', 'No microphone was found.'],
  ['busy', "The microphone can't be used now."],
] as const)(
  'a microphone that is %s says what to do, and Record is there again',
  async (problem, words) => {
    const hum = await showHum();
    press('Record');
    expect(status()).toBe('Allow the microphone if your browser asks.');

    await hum.refuse(problem);

    expect(status()).toContain(words);
    expect(screen.getByRole('button', { name: 'Record' })).toBeTruthy();
  },
);

test('silence and a hiss each say so, and the tune from before stays', async () => {
  const hum = await showHum();
  await record(hum, sing(TUNE_NOTES));

  await record(hum, quiet(2));
  expect(status()).toContain('Nothing was heard.');
  await record(
    hum,
    quiet(2).map((moment) => ({ ...moment, level: 0.1 })),
  );

  expect(status()).toContain('No clear notes were heard.');
  expect(shownNotes()).toEqual(TUNE_WORDS);
});

test('Play stops the recording and keeps what was heard', async () => {
  const hum = await showHum();
  press('Record');
  await hum.allow();
  hum.hear(sing(TUNE_NOTES));

  await hum.send('run.started');

  expect(hum.record.letGo).toBe(1);
  expect(shownNotes()).toEqual(TUNE_WORDS);
  expect(status()).toBe('Recording stopped because the program started. 7 notes.');
});

test('an unplugged microphone, a hidden page and three minutes each end the recording and say why', async () => {
  const hum = await showHum();
  press('Record');
  await hum.allow();
  hum.hear(sing(TUNE_NOTES));
  hum.unplug();
  expect(status()).toContain('the microphone was turned off');

  press('Record');
  await hum.allow();
  hum.hear(sing(TUNE_NOTES));
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  await hum.send('program.changed');
  expect(status()).toContain('you left the page');

  press('Record');
  await hum.allow();
  hum.hear([...sing(TUNE_NOTES), ...quiet(1, 179.5)]);
  expect(status()).toContain('after 3 minutes');
  expect(hum.record.letGo).toBe(3);
});

test('a closed tool or another project lets go of the microphone and throws the recording away', async () => {
  const hum = await showHum();
  press('Record');
  await hum.allow();
  hum.hear(sing(TUNE_NOTES));

  await hum.send('program.opened');
  expect(hum.record.letGo).toBe(1);

  press('Record');
  await hum.allow();
  hum.unmount();
  expect(hum.record.letGo).toBe(2);
  expect(hum.record.kept).toEqual([]);
});

test('a microphone allowed only after Stop, or after the tool closed, is let go at once', async () => {
  const hum = await showHum();
  press('Record');
  press('Stop');
  await hum.allow();
  expect(hum.record.letGo).toBe(1);
  expect(status()).toBe('Ready to listen.');

  press('Record');
  hum.unmount();
  await hum.allow();
  expect(hum.record.letGo).toBe(2);
});

test('someone who hums faster than the project gets a tempo of their own', async () => {
  const hum = await showHum();
  const fast = [48, 50, 52, 53, 55, 53, 52, 50, 48].map((key) => ({ key, seconds: 0.44 }));

  await record(hum, sing(fast));

  expect(screen.getByRole('spinbutton')).toHaveProperty('value', '120');
  expect(status()).toContain('the tempo is now 120');
});

test('a recording is unsaved work until Stop', async () => {
  const hum = await showHum();
  press('Record');
  await hum.allow();
  hum.hear(sing(TUNE_NOTES));
  expect(hum.record.hasUnsavedWork).toBe(true);

  press('Stop');

  expect(hum.record.hasUnsavedWork).toBe(false);
});
