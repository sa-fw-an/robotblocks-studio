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
