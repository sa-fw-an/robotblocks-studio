import { expect, test } from 'vitest';
import { makeTestSound, TONE } from './fakes';

const PIANO = 'sound.piano';

test('a held preview sounds until its channel is let go, then fades out at once', async () => {
  const { sound, events, clock } = await makeTestSound();
  sound.holdNow({ ...TONE, channel: 'keys/a', hz: 440 });
  clock.now = 2;

  sound.releaseNow('keys/a');

  expect(events).toMatchObject([
    { kind: 'start', voice: 0, at: 0, length: 30 },
    { kind: 'stop', voice: 0, at: 2 },
  ]);
});

test('letting go of one channel leaves a preview held on another one sounding', async () => {
  const { sound, events } = await makeTestSound();
  sound.holdNow({ ...TONE, channel: 'keys/a', hz: 440 });
  sound.holdNow({ ...TONE, channel: 'keys/b', hz: 660 });

  sound.releaseNow('keys/a');

  expect(events.filter((event) => event.kind === 'stop')).toEqual([
    { kind: 'stop', voice: 0, at: 0 },
  ]);
});

test('before its instrument has loaded, a held preview plays a short sound, so no release can be missed', async () => {
  const { sound, events } = await makeTestSound();
  sound.registerInstrument(PIANO, {
    kind: 'sample',
    recordings: [{ url: 'piano.mp3', note: 'A4' }],
  });

  sound.holdNow({ ...TONE, instrument: PIANO, channel: 'keys/a', hz: 440 });
  await sound.load([PIANO]);

  expect(events).toMatchObject([{ kind: 'start', length: 0.5 }]);
});

test('a bend slides only the preview held on its channel, without starting it again', async () => {
  const { sound, events, clock } = await makeTestSound();
  sound.holdNow({ ...TONE, channel: 'keys/a', hz: 440 });
  sound.holdNow({ ...TONE, channel: 'keys/b', hz: 660 });
  clock.now = 1;

  sound.bendNow('keys/a', 452);

  expect(events.filter((event) => event.kind !== 'start')).toEqual([
    { kind: 'bend', voice: 0, hz: 452, at: 1 },
  ]);
});
