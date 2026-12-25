import { expect, test } from 'vitest';
import { makeSoundClock } from '../sound-clock';
import { makeTestSound, TONE } from './fakes';

const NOTE = { ...TONE, channel: 'tool', hz: 440, length: 0.5 };

async function makeTestClock() {
  const fake = await makeTestSound();
  return { ...fake, soundClock: makeSoundClock(fake.output, fake.sound.previewParts) };
}

test('sounds start at the clock time they are booked for', async () => {
  const { soundClock, events } = await makeTestClock();

  soundClock.book({ notes: [NOTE], hits: [] }, 3);

  expect(events).toContainEqual(expect.objectContaining({ kind: 'start', hz: 440, at: 3 }));
});

test('a sound booked for a time already past starts now', async () => {
  const { soundClock, events, clock } = await makeTestClock();
  clock.now = 5;

  soundClock.book({ notes: [], hits: [NOTE] }, 3);

  expect(events).toContainEqual(expect.objectContaining({ kind: 'start', at: 5 }));
});

test('cancelling drops what has not started, on these channels only', async () => {
  const { soundClock, events, clock } = await makeTestClock();
  soundClock.book({ notes: [NOTE], hits: [] }, 1);
  soundClock.book({ notes: [NOTE], hits: [] }, 3);
  soundClock.book({ notes: [{ ...NOTE, channel: 'other' }], hits: [] }, 3);
  clock.now = 1.2;

  soundClock.cancelBooked(['tool']);

  expect(events.filter((event) => event.kind === 'stop')).toEqual([
    { kind: 'stop', voice: 1, at: 1.2 },
  ]);
});
