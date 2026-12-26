// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { notePlayed, threadStarted } from './make-song';
import { showPlayAlong } from './show-play-along';
import type { Shown } from './show-play-along';

const TUNE = [threadStarted('s1', 'Tune'), notePlayed('0'), notePlayed('1/4', { hz: [493.88] })];
const TWO_PARTS = [
  threadStarted('s1', 'Tune'),
  threadStarted('s2'),
  notePlayed('0'),
  notePlayed('0', { thread: 2, hz: [220] }),
];

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function button(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>('button', { name });
}

function status(): string | null {
  return screen.getByRole('status').textContent;
}

async function press(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(button(name));
    await vi.advanceTimersByTimeAsync(0);
  });
}

// Moves the sound clock and draws frames up to that time.
async function hearTo({ clock }: Shown, seconds: number): Promise<void> {
  while (clock.now < seconds) {
    clock.now += 0.05;
    await act(() => vi.advanceTimersByTimeAsync(50));
  }
}

// Sends a message of the app, and lets the tool rest as it does after an edit.
async function hearOfApp({ kernel }: Shown, message: string): Promise<void> {
  await act(async () => {
    kernel.messages.send(message, {});
    await vi.advanceTimersByTimeAsync(0);
  });
  await act(() => vi.advanceTimersByTimeAsync(500));
}

test('the tool opens ready to play, with the piano the song needs', async () => {
  await showPlayAlong(TUNE);

  expect(status()).toBe('Ready when you are');
  expect(button('Play').disabled).toBe(false);
  expect(button('key 57').textContent).toContain('H');
});

test('a project with no notes to play says what to do', async () => {
  await showPlayAlong([threadStarted('s1'), notePlayed('0', { hz: [], drums: ['snare'] })]);

  expect(button('Play').disabled).toBe(true);
  expect(screen.getByText(/There are no notes to play yet/)).toBeTruthy();
});

test('a song cut short says so', async () => {
  await showPlayAlong(TUNE, { endReason: 'timeLimit' });

  expect(status()).toContain('10 minutes');
});

test('a song a block error cut short says where to look', async () => {
  await showPlayAlong(TUNE, { endReason: 'error' });

  expect(status()).toContain('A block has a problem');
});

test('the part is asked for only when there are two', async () => {
  await showPlayAlong(TUNE);
  expect(screen.queryByRole('button', { name: /My part/ })).toBeNull();
  cleanup();

  await showPlayAlong(TWO_PARTS);
  fireEvent.click(screen.getByRole('button', { name: /My part/ }));

  expect(screen.getAllByRole('option').map(({ textContent }) => textContent)).toEqual([
    'Tune',
    'Part 2',
  ]);
});

test('two parts with the same name also get their number', async () => {
  await showPlayAlong([
    threadStarted('s1', 'Choir'),
    threadStarted('s2', 'Choir'),
    notePlayed('0'),
    notePlayed('0', { thread: 2, hz: [220] }),
  ]);
  fireEvent.click(screen.getByRole('button', { name: /My part/ }));

  expect(screen.getAllByRole('option').map(({ textContent }) => textContent)).toEqual([
    'Choir (Part 1)',
    'Choir (Part 2)',
  ]);
});

test('the choices are kept in this browser, and come back', async () => {
  const { kept } = await showPlayAlong(TUNE, { saved: { speed: 0.5, isPartHeard: false } });
  expect(button('Hear my part softly').getAttribute('aria-pressed')).toBe('false');

  await press('Wait for me');

  expect(kept).toEqual([{ speed: 0.5, isPartHeard: false, isWaitMode: true }]);
});

test('a song played to its end gives a summary, with a button for the bars to play again', async () => {
  const shown = await showPlayAlong(TUNE);
  await press('Play');
  // Four clicks, then the first note; H is its letter.
  await hearTo(shown, 2.1);
  const tool = screen.getByRole('status').parentElement;
  if (tool === null) throw new Error('The status line has no tool around it');
  fireEvent.keyDown(tool, { code: 'KeyH', key: 'h' });
  await hearTo(shown, 4);

  expect(status()).toBe('You played 1 of 2 notes');
  await press('Play just those bars');
  expect(status()).toBe('Playing');
});

test('Wait for me names the key it waits for', async () => {
  const shown = await showPlayAlong(TUNE, { saved: { isWaitMode: true } });
  await press('Play');

  await hearTo(shown, 5);

  expect(status()).toBe('Waiting for key 57');
});

test('the program playing pauses the song, and Play stops a program that plays', async () => {
  const shown = await showPlayAlong(TUNE, { status: 'running' });
  await press('Play');
  expect(shown.stopProgram).toHaveBeenCalledTimes(1);

  await hearOfApp(shown, 'run.started');

  expect(status()).toBe('Paused, because your project is playing');
  expect(button('Resume')).toBeTruthy();
});

test('a hidden page pauses the song', async () => {
  await showPlayAlong(TUNE);
  await press('Play');

  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });

  expect(button('Resume')).toBeTruthy();
});

test('a window put away in the tray pauses the song', async () => {
  const shown = await showPlayAlong(TUNE);
  await press('Play');

  vi.spyOn(HTMLCanvasElement.prototype, 'checkVisibility').mockReturnValue(false);
  await hearTo(shown, 0.1);

  expect(button('Resume')).toBeTruthy();
});

test('an edit is read again once it rests, but not in the middle of a song', async () => {
  const shown = await showPlayAlong(TUNE);
  const { renderHeadless } = shown;
  await hearOfApp(shown, 'program.changed');
  expect(renderHeadless).toHaveBeenCalledTimes(2);

  await press('Play');
  await hearOfApp(shown, 'program.changed');
  expect(renderHeadless).toHaveBeenCalledTimes(2);
  expect(status()).toBe('Your project changed. Stop to play the new version.');

  await press('Stop');
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(renderHeadless).toHaveBeenCalledTimes(3);
});

test('while a changed project is being read, the status says so and Play is off', async () => {
  const { kernel } = await showPlayAlong(TUNE);

  await act(async () => {
    kernel.messages.send('program.changed', {});
    await vi.advanceTimersByTimeAsync(0);
  });

  expect(status()).toBe('Reading your song…');
  expect(button('Play').disabled).toBe(true);
});

test('a slow reading of an older project does not replace the newer song', async () => {
  const shown = await showPlayAlong(TUNE);
  const read = await shown.renderHeadless();
  let finishSlowReading: (emptySong: typeof read) => void = () => undefined;
  shown.renderHeadless.mockReturnValueOnce(
    new Promise((resolve) => {
      finishSlowReading = resolve;
    }),
  );
  await hearOfApp(shown, 'program.changed');
  await hearOfApp(shown, 'program.changed');

  await act(async () => {
    finishSlowReading({ ...read, messages: [] });
    await vi.advanceTimersByTimeAsync(0);
  });

  expect(status()).toBe('Ready when you are');
});

test('another project opened in the middle of a song stops it and is read', async () => {
  const shown = await showPlayAlong(TUNE);
  await press('Play');

  await hearOfApp(shown, 'program.opened');

  expect(shown.renderHeadless).toHaveBeenCalledTimes(2);
  expect(status()).toBe('Ready when you are');
});

test('another project opened after a pause no longer says why the last one paused', async () => {
  const shown = await showPlayAlong(TUNE);
  await press('Play');
  await hearOfApp(shown, 'run.started');

  await hearOfApp(shown, 'program.opened');

  expect(status()).toBe('Ready when you are');
});

test('an on-screen key sounds and shows while it is held, also by Enter, and lets go when the window loses the keyboard', async () => {
  const { held } = await showPlayAlong(TUNE);
  const key = button('key 57');

  fireEvent.keyDown(key, { key: 'Enter' });
  expect(key.getAttribute('aria-pressed')).toBe('true');
  fireEvent.blur(window);

  expect(key.getAttribute('aria-pressed')).toBe('false');
  expect(held).toEqual(['play-along/key/screen/57']);
});

test('one piano key is a Tab stop, and the arrows reach the others', async () => {
  await showPlayAlong(TUNE);
  const keys = screen.getByRole('group', { name: 'Piano' }).querySelectorAll('button');

  fireEvent.keyDown(button('key 53'), { key: 'ArrowRight' });

  expect(document.activeElement).toBe(button('key 54'));
  expect([...keys].filter(({ tabIndex }) => tabIndex === 0)).toEqual([button('key 54')]);
});

test('a MIDI piano plays, and pulling it out lets go of its keys and pauses the song', async () => {
  const input = { state: 'connected', onmidimessage: undefined as unknown };
  const access = { inputs: new Map([['a', input]]), onstatechange: undefined as unknown };
  vi.stubGlobal('navigator', { requestMIDIAccess: () => Promise.resolve(access) });
  await showPlayAlong(TUNE);
  await press('Connect MIDI');
  await press('Play');

  const hear = input.onmidimessage as (event: { data: number[]; timeStamp: number }) => void;
  act(() => {
    hear({ data: [0x90, 69, 80], timeStamp: 0 });
  });
  expect(button('key 57').getAttribute('aria-pressed')).toBe('true');
  input.state = 'disconnected';
  act(() => {
    (access.onstatechange as () => void)();
  });

  expect(button('key 57').getAttribute('aria-pressed')).toBe('false');
  expect(status()).toBe('The MIDI piano was unplugged');
});
