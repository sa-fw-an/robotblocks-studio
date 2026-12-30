// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeApiStandIns } from '@rbs/kernel';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { startFilm } from '../film/start-film';
import { IntroFilm } from '../intro-film';

vi.mock('../film/start-film', () => ({ startFilm: vi.fn() }));
const startFilmStandIn = vi.mocked(startFilm);
const stop = vi.fn();
const SKIP = 'Skip';

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(document, 'fonts', {
    value: { ready: Promise.resolve() },
    configurable: true,
  });
  startFilmStandIn.mockResolvedValue({ titleReady: Promise.resolve(), stop });
});

afterEach(() => {
  cleanup();
  stop.mockClear();
  startFilmStandIn.mockReset();
  vi.useRealTimers();
});

// Just enough of the browser's audio for the film's sounds to be put on its clock.
const audioValue = () => ({
  setValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
  setTargetAtTime: vi.fn(),
});
const audioNode = () => ({
  connect: (next: unknown) => next,
  start: vi.fn(),
  stop: vi.fn(),
  frequency: audioValue(),
  gain: audioValue(),
});
class AudioStandIn {
  currentTime = 0;
  destination = {};
  createGain = audioNode;
  createOscillator = audioNode;
  close = vi.fn();
}

async function showFilm(isStill = false) {
  const calls = { end: vi.fn(), fail: vi.fn(), pressedOutside: vi.fn() };
  const shown = render(
    <div onClick={calls.pressedOutside}>
      <IntroFilm
        api={{ ...makeApiStandIns(), text: { ...makeApiStandIns().text, find: (key) => key } }}
        isStill={isStill}
        skipButton={<button type="button">{SKIP}</button>}
        end={calls.end}
        fail={calls.fail}
      />
    </div>,
  );
  await act(() => vi.dynamicImportSettled());
  return { ...calls, unmount: shown.unmount };
}

test('the film starts in the view, and the first caption comes at 0.7 seconds', async () => {
  await showFilm();

  expect(startFilmStandIn).toHaveBeenCalledOnce();
  act(() => {
    vi.advanceTimersByTime(700);
  });

  expect(screen.getByText('captions.quiet')).toBeTruthy();
});

test('at 21.5 seconds the film tells the base it has ended', async () => {
  const { end } = await showFilm();

  act(() => {
    vi.advanceTimersByTime(21500);
  });

  expect(end).toHaveBeenCalledOnce();
});

test('when the view goes, as the base hands over, the film frees everything it holds', async () => {
  const { unmount } = await showFilm();

  unmount();

  expect(stop).toHaveBeenCalledOnce();
});

test('work on the film goes on while the view shows, and ends once the view goes', async () => {
  vi.useRealTimers();
  const { unmount } = await showFilm();
  const letPageAnswer = startFilmStandIn.mock.calls[0]?.[3];

  await expect(letPageAnswer?.()).resolves.toBeUndefined();
  unmount();

  await expect(letPageAnswer?.()).rejects.toThrow('The intro was left');
});

test('a film still not ready after 15 seconds, as on a very slow computer, gives way to the still title', async () => {
  startFilmStandIn.mockReturnValue(new Promise(() => {}));
  const { fail } = await showFilm();

  act(() => {
    vi.advanceTimersByTime(15000);
  });

  expect(fail).toHaveBeenCalledOnce();
});

test('a browser without 3D tells the base the film cannot play', async () => {
  startFilmStandIn.mockImplementation(() => {
    throw new Error('No WebGL');
  });

  const { fail } = await showFilm();

  expect(fail).toHaveBeenCalledOnce();
});

test('a computer without a graphics card gets the still title at once, and never builds the film', async () => {
  const processorDrawing = {
    RENDERER: 1,
    getExtension: () => null,
    getParameter: () => 'Google SwiftShader',
  };
  const usual = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext') ?? {};
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    value: () => processorDrawing,
    configurable: true,
  });

  const { fail } = await showFilm();

  expect(fail).toHaveBeenCalledOnce();
  expect(startFilmStandIn).not.toHaveBeenCalled();
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', usual);
});

test('Sound is off at first, and pressing it switches it on without leaving the intro', async () => {
  vi.stubGlobal('AudioContext', AudioStandIn);
  const { pressedOutside } = await showFilm();
  const sound = screen.getByRole('button', { name: 'soundOff' });

  expect(sound.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(sound);

  expect(screen.getByRole('button', { name: 'soundOn' }).getAttribute('aria-pressed')).toBe('true');
  expect(pressedOutside).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

test('Sound pressed while the film still loads stays on, and its sounds start with the film', async () => {
  const oscillatorsMade = vi.fn(audioNode);
  vi.stubGlobal(
    'AudioContext',
    class extends AudioStandIn {
      override createOscillator = oscillatorsMade;
    },
  );
  let fontsLoaded = () => {};
  const fontsReady = new Promise<void>((resolve) => {
    fontsLoaded = resolve;
  });
  Object.defineProperty(document, 'fonts', { value: { ready: fontsReady }, configurable: true });
  await showFilm();

  fireEvent.click(screen.getByRole('button', { name: 'soundOff' }));
  expect(screen.getByRole('button', { name: 'soundOn' }).getAttribute('aria-pressed')).toBe('true');
  fontsLoaded();
  await act(() => vi.dynamicImportSettled());

  expect(oscillatorsMade).toHaveBeenCalled();
  vi.unstubAllGlobals();
});

test('the still frame shows the title, its line and Continue, with no Skip', async () => {
  const { end } = await showFilm(true);

  expect(startFilmStandIn.mock.calls[0]?.[2]).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'continue' }));

  expect(screen.getByText('tagline')).toBeTruthy();
  expect(end).toHaveBeenCalled();
});

test('the still frame shows Continue at once, before its 3D frame has loaded', async () => {
  Object.defineProperty(document, 'fonts', {
    value: { ready: new Promise<void>(() => {}) },
    configurable: true,
  });

  await showFilm(true);

  expect(startFilmStandIn).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'continue' })).toBeTruthy();
});
