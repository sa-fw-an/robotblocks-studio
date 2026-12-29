import { expect, test } from 'vitest';
import type { DrumsNamesService } from '../services';
import { startDrums } from './start-drums';

async function findNames(): Promise<DrumsNamesService> {
  const { kernel } = await startDrums();
  return kernel.apiFor('drums').services.get<DrumsNamesService>('drums.names');
}

test('drums.names gives a kit sound its words, as the drum wheel shows them', async () => {
  const names = await findNames();

  expect(names.nameOf('drums.snare')).toBe('snare drum');
  expect(names.nameOf('drums.triangle-bell')).toBe('triangle bell');
});

test('drums.names gives a noise its words, as the noise dropdown shows them', async () => {
  const names = await findNames();

  expect(names.nameOf('drums.white-noise')).toBe('white noise');
});

test('drums.names gives back a name it does not know as it is', async () => {
  const names = await findNames();

  expect(names.nameOf('sampler.my-sound')).toBe('sampler.my-sound');
});

test('drums.names tells the kind of each drum, and of no other sound', async () => {
  const names = await findNames();

  expect(names.kindOf('drums.soft-snare')).toBe('snare');
  expect(names.kindOf('drums.crash')).toBe('bell');
  expect(names.kindOf('drums.taiko')).toBeUndefined();
  expect(names.kindOf('drums.white-noise')).toBeUndefined();
});

test('each General MIDI key, and each head at a staff place, reads back as one sound, and no place is left out', async () => {
  const written = (await findNames()).listWritten();
  const keys = written.flatMap(({ midi }) => midi?.reads ?? []);
  const places = written.flatMap(({ place }) => (place?.reads === undefined ? [] : [place]));
  const heads = places.map(({ step, octave, head }) => `${step}${String(octave)} ${head}`);
  const anyHeads = places
    .filter(({ reads }) => reads === 'any-head')
    .map(({ step, octave }) => `${step}${String(octave)}`);
  const allPlaces = written.flatMap(({ place }) =>
    place === undefined ? [] : [`${place.step}${String(place.octave)}`],
  );

  expect(keys).toEqual([...new Set(keys)]);
  expect(heads).toEqual([...new Set(heads)]);
  expect(anyHeads.sort()).toEqual([...new Set(allPlaces)].sort());
});
