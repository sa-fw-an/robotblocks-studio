import { expect, test } from 'vitest';
import contents from '../main';
import { startDrums } from './start-drums';

const drumSlotType = contents.slotTypes?.[0];

test('starting adds every kit sound to the sound service as a synth, with no sample files', async () => {
  const { record } = await startDrums();

  expect(record.registered.map((instrument) => instrument.name)).toEqual([
    'drums.kick',
    'drums.snare',
    'drums.tom',
    'drums.floor-tom',
    'drums.hi-hat',
    'drums.ride-bell',
    'drums.cow-bell',
    'drums.clang',
    'drums.bubbles',
    'drums.raindrop',
  ]);
  for (const instrument of record.registered) expect(instrument.source.kind).toBe('synth');
});

test('before Play, the drums typed into drum slots are loaded with sound.load()', async () => {
  const { kernel, record } = await startDrums(['snare', 'clang']);

  await contents.run?.prepare?.(kernel.apiFor('drums'));

  expect(record.loads).toEqual([['drums.snare', 'drums.clang']]);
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
