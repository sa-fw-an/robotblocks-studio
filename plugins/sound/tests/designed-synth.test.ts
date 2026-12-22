import { expect, test } from 'vitest';
import type { SynthDesign } from '../services';
import { makeTestSound } from './fakes';

const BELL: SynthDesign = {
  synth: { kind: 'fm', modulationIndex: 5, harmonicity: 1 },
  partials: [],
  envelope: { attack: 0.01, decay: 0.5, sustain: 0.6, release: 0.01 },
  filters: [],
  effects: [],
};

test('a designed synth plays its design at the pitch it is booked at', async () => {
  const { sound, events } = await makeTestSound();
  sound.registerInstrument('timbre.bell', { kind: 'designed-synth', design: BELL });
  await sound.load(['timbre.bell']);

  sound.play({
    channel: 'one',
    instrument: 'timbre.bell',
    hz: 523.25,
    at: 1,
    length: 0.5,
    volume: 50,
  });

  expect(events).toContainEqual(
    expect.objectContaining({
      kind: 'start',
      sound: { kind: 'designed-synth', design: BELL },
      hz: 523.25,
      at: 1,
    }),
  );
});

test('a designed synth loads no files and plays a tune, so the instrument picker lists it', async () => {
  const { sound, loadedUrls } = await makeTestSound();
  sound.registerInstrument('timbre.bell', { kind: 'designed-synth', design: BELL });

  const report = await sound.load(['timbre.bell']);

  expect(report.failed).toEqual([]);
  expect(loadedUrls).toEqual([]);
  expect(sound.listTunedInstruments()).toContain('timbre.bell');
});

test('designing an instrument again replaces what it plays from then on', async () => {
  const { sound, events } = await makeTestSound();
  sound.registerInstrument('timbre.bell', { kind: 'designed-synth', design: BELL });
  await sound.load(['timbre.bell']);
  const louder = { ...BELL, synth: { kind: 'am', harmonicity: 2 } } satisfies SynthDesign;

  sound.registerInstrument('timbre.bell', { kind: 'designed-synth', design: louder });
  await sound.load(['timbre.bell']);
  sound.play({ channel: 'one', instrument: 'timbre.bell', hz: 440, at: 0, length: 1, volume: 50 });

  expect(events.at(-1)).toMatchObject({ sound: { design: { synth: { kind: 'am' } } } });
});

test("a next note cuts a long release that still sounds 0.8 s after its note's end", async () => {
  const { sound, events } = await makeTestSound();
  const design = { ...BELL, envelope: { ...BELL.envelope, release: 1 } };
  sound.registerInstrument('timbre.bell', { kind: 'designed-synth', design });
  await sound.load(['timbre.bell']);
  const note = { channel: 'one', instrument: 'timbre.bell', hz: 440, length: 1, volume: 50 };

  sound.play({ ...note, at: 0 });
  sound.play({ ...note, at: 1.8 });

  expect(events).toContainEqual({ kind: 'stop', voice: 0, at: 1.8 });
});
