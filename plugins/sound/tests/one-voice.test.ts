import { expect, test } from 'vitest';
import { makeTestSound, TONE } from './fakes';

const PIANO = { instrument: 'sound.piano', volume: 100 };
const CHANNEL = '1/sound.test';

async function makeSoundWithPiano() {
  const made = await makeTestSound();
  made.sound.registerInstrument(PIANO.instrument, {
    kind: 'sample',
    recordings: [{ url: 'piano.mp3', note: 'C4' }],
  });
  await made.sound.load([PIANO.instrument]);
  return made;
}

test("a synth's next note cuts the last note's fade-out, as v3's one-voice synths do", async () => {
  const { sound, events } = await makeTestSound();
  sound.play({ ...TONE, channel: CHANNEL, hz: 392, at: 0, length: 1 });
  sound.play({ ...TONE, channel: CHANNEL, hz: 330, at: 1, length: 1 });

  expect(events.filter((event) => event.kind === 'stop')).toEqual([
    { kind: 'stop', voice: 0, at: 1 },
  ]);
});

test("a synth's next note follows on from the last one; the first note doesn't", async () => {
  const { sound, events } = await makeTestSound();
  sound.play({ ...TONE, channel: CHANNEL, hz: 392, at: 0, length: 1 });
  sound.play({ ...TONE, channel: CHANNEL, hz: 330, at: 1, length: 1 });

  const starts = events.flatMap((event) => (event.kind === 'start' ? [event.isFollowingOn] : []));
  expect(starts).toEqual([undefined, true]);
});

test("a synth's chord notes all play: none of them is fading out yet", async () => {
  const { sound, events } = await makeTestSound();
  sound.play({ ...TONE, channel: CHANNEL, hz: 262, at: 0, length: 1 });
  sound.play({ ...TONE, channel: CHANNEL, hz: 330, at: 0, length: 1 });

  expect(events.some((event) => event.kind === 'stop')).toBe(false);
});

test("another thread's note on the same synth leaves this thread's fade-out alone", async () => {
  const { sound, events } = await makeTestSound();
  sound.play({ ...TONE, channel: CHANNEL, hz: 392, at: 0, length: 1 });
  sound.play({ ...TONE, channel: '2/sound.test', hz: 330, at: 1, length: 1 });

  expect(events.some((event) => event.kind === 'stop')).toBe(false);
});

test("a recorded instrument's notes ring into each other, as v3's sampler lets them", async () => {
  const { sound, events } = await makeSoundWithPiano();
  sound.play({ ...PIANO, channel: CHANNEL, hz: 392, at: 0, length: 1 });
  sound.play({ ...PIANO, channel: CHANNEL, hz: 330, at: 1, length: 1 });

  expect(events.some((event) => event.kind === 'stop')).toBe(false);
});

test('a next note that rounding puts a hair before the last note ends still follows on', async () => {
  const { sound, events } = await makeTestSound();
  // The first note ends at 0.1 + 0.2, which is 0.30000000000000004, a hair after 0.3.
  sound.play({ ...TONE, channel: CHANNEL, hz: 392, at: 0.1, length: 0.2 });
  sound.play({ ...TONE, channel: CHANNEL, hz: 330, at: 0.3, length: 1 });

  expect(events.filter((event) => event.kind === 'stop')).toEqual([
    { kind: 'stop', voice: 0, at: 0.3 },
  ]);
});
