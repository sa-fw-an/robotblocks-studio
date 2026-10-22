import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { BUILT_IN_INSTRUMENTS } from '../instruments';
import type { Recording } from '../services';

// The note each recording was made at, from v3's SAMPLECENTERNO and MULTIPITCH.
const V3_BASE_NOTES: Record<string, string[]> = {
  piano: ['C4'],
  harmonium: ['C4'],
  celeste: ['C3'],
  violin: ['C5'],
  viola: ['D4'],
  cello: ['C3'],
  'double-bass': ['C4'],
  guitar: ['C4'],
  'acoustic-guitar': ['C4'],
  'electric-guitar': ['C3'],
  bass: ['C3'],
  banjo: ['C6'],
  mandolin: ['A4', 'A5', 'A6'],
  sitar: ['C4'],
  koto: ['C5'],
  dulcimer: ['C4'],
  flute: ['F#5'],
  // v3 says C4, but the recording sounds G4.
  clarinet: ['G4'],
  saxophone: ['C5'],
  oboe: ['C4'],
  bassoon: ['D4'],
  trumpet: ['C3'],
  trombone: ['C3'],
  tuba: ['C4'],
  xylophone: ['C4'],
  vibraphone: ['C5'],
};
const SAMPLES_FOLDER = new URL('../samples/', import.meta.url);

function recordingsOf(name: string): Recording[] {
  const source = BUILT_IN_INSTRUMENTS.find((instrument) => instrument.name === name)?.source;
  return source?.kind === 'sample' ? source.recordings : [];
}

test("all 26 of v3's sampled instruments play recordings, at v3's base notes", () => {
  for (const [name, notes] of Object.entries(V3_BASE_NOTES)) {
    expect(recordingsOf(name).map((recording) => recording.note)).toEqual(notes);
  }
  const sampled = BUILT_IN_INSTRUMENTS.filter((instrument) => instrument.source.kind === 'sample');
  expect(sampled).toHaveLength(Object.keys(V3_BASE_NOTES).length);
});

test('every recording an instrument names is a file in samples/, and every file there is used', () => {
  const urls = Object.keys(V3_BASE_NOTES).flatMap((name) =>
    recordingsOf(name).map((recording) => recording.url),
  );
  for (const url of urls) expect(existsSync(fileURLToPath(url))).toBe(true);
  const files = readdirSync(SAMPLES_FOLDER).filter((file) => file.endsWith('.mp3'));
  expect(files.map((file) => new URL(file, SAMPLES_FOLDER).href).sort()).toEqual(urls.sort());
});

test('the simple synths stay synths, and only the sine instrument is a pure sine', () => {
  const synths = BUILT_IN_INSTRUMENTS.flatMap(({ name, source }) =>
    source.kind === 'synth' ? [[name, source.synth]] : [],
  );
  expect(synths).toEqual([
    ['electronic-synth', 'electronic'],
    ['sine', 'sine'],
    ['square', 'square'],
    ['triangle', 'triangle'],
    ['sawtooth', 'sawtooth'],
    ['am', 'am'],
    ['fm', 'fm'],
    ['duo', 'duo'],
  ]);
});
