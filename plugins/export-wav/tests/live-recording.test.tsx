// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { LiveLight } from '../live-light';
import { startLive } from './start-live';

// What the stand-in listener did. It hears nothing: the browser test checks the real one.
const heard = vi.hoisted(() => ({ streams: 0, opened: 0, hasFinished: false, canOpen: true }));

vi.mock('../sound-listener', () => ({
  canListen: () => true,
  openListener: () => {
    heard.opened += 1;
    if (!heard.canOpen) return Promise.reject(new Error('no worklet'));
    return Promise.resolve({
      start: () => {
        heard.streams += 1;
      },
      finish: () => {
        heard.hasFinished = true;
        return new Blob(['a WAV file']);
      },
    });
  },
}));

afterEach(() => {
  heard.streams = 0;
  heard.opened = 0;
  heard.canOpen = true;
  heard.hasFinished = false;
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('it plays the project, and starts to record only when the run starts', async () => {
  const live = await startLive();

  await live.record();
  expect(heard.streams).toBe(0);
  await live.send('run.started');

  expect(live.calls).toEqual(['play']);
  expect(heard.streams).toBe(1);
});

test('stopping the program saves what was heard as a WAV named after the project', async () => {
  const live = await startLive();
  await live.record();
  await live.send('run.started');

  await live.send('run.stopped');

  expect(live.notified).toEqual(['export-wav.live.saved']);
  expect(live.downloads).toEqual(['Any.wav']);
  expect(live.isReleased()).toBe(true);
});

test('a program that ends by itself is recorded until its last notes have faded', async () => {
  const live = await startLive();
  await live.record();
  await live.send('run.started');
  vi.useFakeTimers();

  await live.send('run.finished');
  vi.advanceTimersByTime(1400);
  expect(heard.hasFinished).toBe(false);
  vi.advanceTimersByTime(200);

  expect(heard.hasFinished).toBe(true);
});

test('the toolbar shows Stop only while it records, and Stop ends the run too', async () => {
  const live = await startLive();
  render(<LiveLight api={live.api} />);
  expect(screen.queryByRole('group')).toBeNull();
  await live.record();
  await live.send('run.started');

  fireEvent.click(await screen.findByRole('button', { name: 'export-wav.live.stop' }));

  expect(live.calls).toEqual(['play', 'stop']);
  expect(screen.queryByRole('group')).toBeNull();
});

test('a project where nothing starts on Play says so, and can be tried again', async () => {
  const live = await startLive({ hasPlayStack: false });

  await live.record();

  await waitFor(() => {
    expect(live.notified).toEqual(['export-wav.live.nothingPlays']);
  });
  await live.record();
  expect(live.calls).toEqual(['play', 'play']);
});

test('a run without a recording asked for is not recorded', async () => {
  const live = await startLive();

  await live.send('run.started');

  expect(heard.streams).toBe(0);
});

test('pressing Record twice starts one recording', async () => {
  const live = await startLive();

  live.press();
  await live.record();

  expect(heard.opened).toBe(1);
  expect(live.calls).toEqual(['play']);
});

test('a browser that cannot get ready to listen says so, and Record can be pressed again', async () => {
  const live = await startLive();
  heard.canOpen = false;

  live.press();
  await waitFor(() => {
    expect(live.notified).toEqual(['export-wav.live.cannotRecord']);
  });

  heard.canOpen = true;
  await live.record();
  expect(live.calls).toEqual(['play']);
});
