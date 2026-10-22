import { expect, test } from 'vitest';
import contents from '../main';
import { startDrums } from './start-drums';

const drumSlotType = contents.slotTypes?.[0];

test('starting adds the full kit and the noises to the sound service as synths, with no samples', async () => {
  const { record } = await startDrums();

  expect(record.registered.map((instrument) => instrument.name)).toEqual([
    'drums.kick',
    'drums.snare',
    'drums.tom',
    'drums.floor-tom',
    'drums.bass-drum',
    'drums.cup-drum',
    'drums.darbuka-drum',
    'drums.taiko',
    'drums.hi-hat',
    'drums.ride-bell',
    'drums.cow-bell',
    'drums.triangle-bell',
    'drums.finger-cymbals',
    'drums.chime',
    'drums.gong',
    'drums.clang',
    'drums.crash',
    'drums.bottle',
    'drums.clap',
    'drums.slap',
    'drums.splash',
    'drums.bubbles',
    'drums.raindrop',
    'drums.white-noise',
    'drums.pink-noise',
    'drums.brown-noise',
  ]);
  for (const instrument of record.registered) expect(instrument.source.kind).toBe('synth');
});

test('before Play, the drums typed into drum slots are loaded with sound.load()', async () => {
  const { kernel, record } = await startDrums(['snare', 'clang']);

  await contents.run?.prepare?.(kernel.apiFor('drums'));

  expect(record.loads).toEqual([['drums.snare', 'drums.clang']]);
});

test('before Play, the noises picked in dropdown slots are loaded too, and other dropdown values are not', async () => {
  const { kernel, record } = await startDrums(['kick'], ['brown-noise', 'letter']);

  await contents.run?.prepare?.(kernel.apiFor('drums'));

  expect(record.loads).toEqual([['drums.kick', 'drums.brown-noise']]);
});

test('a drum slot value the kit lacks is not loaded', async () => {
  const { kernel, record } = await startDrums(['kick', 'banjo', 7]);

  await contents.run?.prepare?.(kernel.apiFor('drums'));

  expect(record.loads).toEqual([['drums.kick']]);
});

test('typed text in a drum slot is read as a kit sound, or not at all', () => {
  expect(drumSlotType?.fromText(' hi-hat ')).toBe('hi-hat');
  expect(drumSlotType?.fromText('banjo')).toBeUndefined();
});

test('a drum slot shows its value as the drum id', () => {
  expect(drumSlotType?.toText('floor-tom')).toBe('floor-tom');
});

test('every kit sound released in v0.1.0 keeps its id', () => {
  const releasedDrums = ['kick', 'snare', 'tom', 'floor-tom', 'hi-hat', 'ride-bell', 'cow-bell'];
  const releasedEffects = ['clang', 'bubbles', 'raindrop'];

  for (const id of [...releasedDrums, ...releasedEffects]) {
    expect(drumSlotType?.fromText(id)).toBe(id);
  }
});
