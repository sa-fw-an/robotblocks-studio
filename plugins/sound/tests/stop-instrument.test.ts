import { expect, test } from 'vitest';
import { makeTestSound, TONE } from './fakes';

const BELL = { instrument: 'sound.bell', volume: 100 };

async function makeSoundWithBell() {
  const made = await makeTestSound();
  made.sound.registerInstrument(BELL.instrument, { kind: 'synth', synth: 'square', hz: 440 });
  await made.sound.load([BELL.instrument]);
  return made;
}

test('stopping an instrument fades out its sounding voices from that time, and no others', async () => {
  const { sound, events } = await makeSoundWithBell();
  sound.play({ ...TONE, channel: '1/sound.sine', hz: 440, at: 0, length: 4 });
  sound.play({ ...BELL, channel: '1/sound.bell', hz: 440, at: 0, length: 4 });

  sound.stopInstrument(TONE.instrument, 1);

  expect(events.filter((event) => event.kind === 'stop')).toEqual([
    { kind: 'stop', voice: 0, at: 1 },
  ]);
});

test('a voice booked to start after the stop still plays', async () => {
  const { sound, events } = await makeTestSound();
  sound.play({ ...TONE, channel: '1/sound.sine', hz: 440, at: 2, length: 1 });

  sound.stopInstrument(TONE.instrument, 1);

  expect(events.some((event) => event.kind === 'stop')).toBe(false);
});

test('in a headless render the stop is recorded instead', async () => {
  const { sound, events, render } = await makeTestSound();
  render.isOn = true;

  sound.stopInstrument(TONE.instrument, 1.5);

  expect(render.bookings).toEqual([
    { name: 'sound.stopInstrument', runTime: 1.5, data: { instrument: TONE.instrument } },
  ]);
  expect(events).toEqual([]);
});
