import { runHeadless } from '@rbs/engine';
import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect } from 'vitest';
import type { ImportSongService, SongsRead } from '../../../plugins/import-song/services';
import { addParts, songParts } from '../../../plugins/import-song/song-parts';
import { openProject, startTestBase } from './test-base';
import type { TestBase } from './test-base';

const PLUGINS = [
  'logic',
  'sound',
  'music',
  'drums',
  'tools',
  'import-song',
  'import-midi',
  'import-abc',
  'import-musicxml',
];

const EMPTY_PROJECT = {
  format: 1,
  id: 'p_import',
  title: 'Imported',
  created: '2026-11-03T00:00:00Z',
  modified: '2026-11-03T00:00:00Z',
  app: '0.7.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

/** The real plugins with every reader of Import Music, and an empty project open. */
export async function startEmpty(): Promise<TestBase> {
  const base = await startTestBase(PLUGINS);
  openProject(base, JSON.stringify(EMPTY_PROJECT));
  return base;
}

/** Reads a file as Import Music does, with the reader of its name's ending. */
export function readFile(base: TestBase, fileName: string, bytes: Uint8Array): SongsRead {
  const api = base.kernel.apiFor('import-song');
  const readers = api.services.get<ImportSongService>('import-song').listReaders();
  const reader = readers.find((each) => each.extensions.some((end) => fileName.endsWith(end)));
  return reader?.read(bytes) ?? { problem: 'no reader' };
}

/** Reads a file as Import Music does, and adds every part of its first song. */
export function importInto(base: TestBase, fileName: string, bytes: Uint8Array): void {
  const api = base.kernel.apiFor('import-song');
  const read = readFile(base, fileName, bytes);
  if ('problem' in read) throw new Error(`The file was not read: ${read.problem}`);
  const song = read.songs[0]?.song;
  if (song === undefined) throw new Error('The file has no song');
  addParts(api, songParts(api, song) ?? []);
}

/** A list field of a message's data, or an empty list. */
export function listIn(data: PlainValue, field: string): readonly PlainValue[] {
  if (!isPlainObject(data)) return [];
  const value = data[field];
  return isList(value) ? value : [];
}

function describeNote(data: PlainValue): string {
  if (!isPlainObject(data)) return '';
  const { start, length } = data;
  const hz = listIn(data, 'hz').flatMap((each) =>
    typeof each === 'number' ? [each.toFixed(1)] : [],
  );
  const drums = listIn(data, 'drums').filter((each) => typeof each === 'string');
  const sounds = [...hz, ...drums];
  if (typeof start !== 'number' || typeof length !== 'number' || sounds.length === 0) return '';
  const time = (seconds: number) => seconds.toFixed(3).padStart(8, '0');
  return `${time(start)} ${time(length)}: ${sounds.join(' ')}`;
}

/** Each note played as "start length: what sounds", to the millisecond, in time order. */
export async function playedNotes(base: TestBase): Promise<string[]> {
  const result = await runHeadless(base.runParts, { seed: 1 });
  expect(result.errors).toEqual([]);
  return result.messages
    .filter((message) => message.name === 'music.notePlayed')
    .map((message) => describeNote(message.data))
    .filter((note) => note !== '')
    .toSorted();
}

type Heard = { start: number; end: number; hz: number };

// Times this close are one time; seconds add up with tiny rounding errors.
const SAME_SECONDS = 1e-9;

function numbersIn(data: PlainValue, field: string): number[] {
  return listIn(data, field).filter((each) => typeof each === 'number');
}

// A pitch held on from the note before (a tie) lengthens the sound already heard, not a new one.
function hearNote(heard: Heard[], data: PlainValue): void {
  if (!isPlainObject(data) || typeof data.start !== 'number' || typeof data.length !== 'number') {
    return;
  }
  const { start, length } = data;
  const held = numbersIn(data, 'heldHz');
  for (const hz of numbersIn(data, 'hz')) {
    const before = heard.find(
      (sound) => sound.hz === hz && Math.abs(sound.end - start) < SAME_SECONDS,
    );
    if (before !== undefined && held.includes(hz)) before.end = start + length;
    else heard.push({ start, end: start + length, hz });
  }
}

// A drum hit as "start drum", in seconds.
function drumHits(data: PlainValue): string[] {
  if (!isPlainObject(data) || typeof data.start !== 'number') return [];
  const start = data.start.toFixed(3);
  return listIn(data, 'drums').flatMap((drum) =>
    typeof drum === 'string' ? [`${start} ${drum}`] : [],
  );
}

/** Each sound as the listener hears it, a tie's notes as one: "start length hertz" for a pitch and
 * "start drum" for a drum, in seconds, in time order. */
export async function heardNotes(base: TestBase): Promise<string[]> {
  const result = await runHeadless(base.runParts, { seed: 1 });
  expect(result.errors).toEqual([]);
  const heard: Heard[] = [];
  const played = result.messages.filter((message) => message.name === 'music.notePlayed');
  for (const message of played) hearNote(heard, message.data);
  const pitches = heard.map(
    (sound) =>
      `${sound.start.toFixed(3)} ${(sound.end - sound.start).toFixed(3)} ${sound.hz.toFixed(1)}`,
  );
  return [...pitches, ...played.flatMap((message) => drumHits(message.data))].toSorted();
}
