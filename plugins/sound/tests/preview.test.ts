import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { PreviewStep } from '../services';
import { makeTestSound, TONE } from './fakes';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function stepOf(hz: number, seconds: number): PreviewStep {
  return { seconds, notes: [{ ...TONE, channel: 'tool', hz, length: seconds }], hits: [] };
}

test('a preview books every step on the sound clock, one after another, just after the click', async () => {
  const { sound, events, clock } = await makeTestSound();
  clock.now = 10;

  sound.playPreview([stepOf(440, 0.5), stepOf(660, 0.25), stepOf(880, 1)], () => undefined);
  await vi.advanceTimersByTimeAsync(0);

  expect(events.flatMap((event) => (event.kind === 'start' ? [[event.hz, event.at]] : []))).toEqual(
    [
      [440, 10.05],
      [660, 10.55],
      [880, 10.8],
    ],
  );
});

test('a preview lights each step as it sounds, then nothing after the last', async () => {
  const { sound } = await makeTestSound();
  const shown: (number | undefined)[] = [];

  sound.playPreview([stepOf(440, 0.5), stepOf(660, 0.5)], (step) => shown.push(step));
  await vi.advanceTimersByTimeAsync(600);
  expect(shown).toEqual([0, 1]);
  await vi.advanceTimersByTimeAsync(500);

  expect(shown).toEqual([0, 1, undefined]);
});

test('stopping a preview cancels the steps still to come and lets the one sounding ring out', async () => {
  const { sound, events, clock } = await makeTestSound();
  const stop = sound.playPreview([stepOf(440, 0.5), stepOf(660, 0.5)], () => undefined);
  await vi.advanceTimersByTimeAsync(0);
  clock.now = 0.2;

  stop();

  const stops = events.filter((event) => event.kind === 'stop');
  expect(stops).toContainEqual({ kind: 'stop', voice: 1, at: 0.2 });
  expect(stops).not.toContainEqual(expect.objectContaining({ voice: 0, at: 0.2 }));
});

test('a preview that goes on books its next steps a second early, right after the last ones, until it is stopped', async () => {
  const { sound, events, clock } = await makeTestSound();
  const startsAt = Date.now();
  const move = async (milliseconds: number) => {
    await vi.advanceTimersByTimeAsync(milliseconds);
    clock.now = (Date.now() - startsAt) / 1000;
  };
  const shown: (number | undefined)[] = [];
  const beats = [stepOf(880, 1), stepOf(440, 1)];
  const booked = () => events.flatMap((event) => (event.kind === 'start' ? [event.at] : []));

  const stop = sound.playPreview(
    beats,
    (step) => shown.push(step),
    () => beats,
  );
  await move(1000);
  expect(booked()).toEqual([0.05, 1.05]);
  await move(100);
  expect(booked()).toEqual([0.05, 1.05, 2.05, 3.05]);
  await move(1000);
  stop();
  await move(5000);

  expect(shown).toEqual([0, 1, 2, undefined]);
  expect(booked()).toHaveLength(4);
  expect(events).toContainEqual({ kind: 'stop', voice: 3, at: 2.1 });
});

test('next steps that come too late, after the page was busy for long, start afresh together', async () => {
  const { sound, events, clock } = await makeTestSound();
  const beats = [stepOf(880, 1), stepOf(440, 1)];
  sound.playPreview(
    beats,
    () => undefined,
    () => beats,
  );
  await vi.advanceTimersByTimeAsync(0);
  clock.now = 10;
  await vi.advanceTimersByTimeAsync(1100);

  const booked = events.flatMap((event) => (event.kind === 'start' ? [event.at] : []));
  expect(booked).toEqual([0.05, 1.05, 10.05, 11.05]);
});
