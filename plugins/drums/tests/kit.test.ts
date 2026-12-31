import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import contents from '../main';
import { startDrums } from './start-drums';

const LIVE_RUN = { isHeadless: false };

const drumSlotType = contents.slotTypes?.[0];
const SAMPLES_FOLDER = new URL('../samples/', import.meta.url);

const KIT_AND_NOISES = [
  'drums.kick',
  'drums.heavy-kick',
  'drums.snare',
  'drums.hard-snare',
  'drums.soft-snare',
  'drums.snare-roll',
  'drums.tom',
  'drums.high-tom',
  'drums.mid-tom',
  'drums.low-tom',
  'drums.floor-tom',
  'drums.bass-drum',
  'drums.cup-drum',
  'drums.darbuka-drum',
  'drums.taiko',
  'drums.hi-hat',
  'drums.closed-hi-hat',
  'drums.open-hi-hat',
  'drums.pedal-hi-hat',
  'drums.ride-bell',
  'drums.cow-bell',
  'drums.high-cow-bell',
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
  'drums.cat',
  'drums.cricket',
  'drums.dog',
  'drums.duck',
  'drums.white-noise',
  'drums.pink-noise',
  'drums.brown-noise',
];

test('starting adds the full kit, animals too, as recordings, then the noises as synths', async () => {
  const { record } = await startDrums();

  expect(record.registered.map((instrument) => instrument.name)).toEqual(KIT_AND_NOISES);
  const kinds = record.registered.map((instrument) => instrument.source.kind);
  expect(kinds).toEqual([...Array<string>(38).fill('unpitched-sample'), 'synth', 'synth', 'synth']);
});

test('every kit sound plays a recording that is a file in samples/, and every file there is used', async () => {
  const { record } = await startDrums();
  const urls = record.registered.flatMap(({ source }) =>
    source.kind === 'unpitched-sample' ? [source.url] : [],
  );

  for (const url of urls) expect(existsSync(fileURLToPath(url))).toBe(true);
  const files = readdirSync(SAMPLES_FOLDER).filter((file) => file.endsWith('.mp3'));
  expect(files.map((file) => new URL(file, SAMPLES_FOLDER).href).sort()).toEqual(urls.sort());
});

test('kit sounds keep their default volumes, so volume 50 plays the gong at 70', async () => {
  const { record } = await startDrums();
  const gong = record.registered.find((instrument) => instrument.name === 'drums.gong');

  expect(gong?.source).toMatchObject({ defaultVolume: 70 });
});

test('before Play, the drums and noises in slots are loaded, and values the kit lacks are not', async () => {
  const { kernel, record } = await startDrums(['snare', 'banjo', 7], ['brown-noise', 'letter']);

  await contents.run?.prepare?.(kernel.apiFor('drums'), LIVE_RUN);

  expect(record.loads).toEqual([['drums.snare', 'drums.brown-noise']]);
});

test('typed text in a drum slot is read as a kit sound, or not at all', () => {
  expect(drumSlotType?.fromText(' hi-hat ')).toBe('hi-hat');
  expect(drumSlotType?.fromText('banjo')).toBeUndefined();
});
