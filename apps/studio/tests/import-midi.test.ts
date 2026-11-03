import { runHeadless } from '@rbs/engine';
import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { addParts, readParts } from '../../../plugins/import-midi/import-parts';
import { exportWith, startExportBase } from './export-base';
import { openProject, startTestBase } from './test-base';
import type { TestBase } from './test-base';

const PLUGINS = ['logic', 'sound', 'music', 'drums', 'tools', 'import-song', 'import-midi'];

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

// Bytes of a format 0 MIDI file with 480 ticks a quarter note, around one track's events.
function oneTrackFile(events: number[]): Uint8Array {
  const body = [...events, 0, 0xff, 0x2f, 0];
  const header = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0];
  const length = [0, 0, body.length >> 8, body.length & 0xff];
  return Uint8Array.from([...header, 0x4d, 0x54, 0x72, 0x6b, ...length, ...body]);
}

// A violin in D minor (one flat, minor): D4 with its leading note C♯4 (MIDI 61) for a half note,
// then B♭4 (MIDI 70) for a quarter. 960 ticks (a half note) is written 0x87 0x40, 480 is 0x83 0x60.
const D_MINOR_SONG = oneTrackFile([
  ...[0, 0xff, 0x59, 2, 0xff, 1],
  ...[0, 0xc0, 40],
  ...[0, 0x90, 62, 100, 0, 0x90, 61, 100],
  ...[0x87, 0x40, 0x80, 62, 0, 0, 0x80, 61, 0],
  ...[0, 0x90, 70, 100, 0x83, 0x60, 0x80, 70, 0],
]);

async function startEmpty(): Promise<TestBase> {
  const base = await startTestBase(PLUGINS);
  openProject(base, JSON.stringify(EMPTY_PROJECT));
  return base;
}

function importInto(base: TestBase, bytes: Uint8Array): void {
  const api = base.kernel.apiFor('import-midi');
  const read = readParts(api, bytes);
  if ('problem' in read) throw new Error(`The file was not read: ${read.problem}`);
  addParts(api, read.parts);
}

// Each note played as "start: what sounds", to the millisecond, in time order.
async function playedNotes(base: TestBase): Promise<string[]> {
  const result = await runHeadless(base.runParts, { seed: 1 });
  expect(result.errors).toEqual([]);
  return result.messages
    .filter((message) => message.name === 'music.notePlayed')
    .map((message) => describeNote(message.data))
    .filter((note) => note !== '')
    .toSorted();
}

function listIn(data: PlainValue, field: string): readonly PlainValue[] {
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

function pitchesOf(base: TestBase): unknown[] {
  return Object.values(base.program.read().blocks)
    .filter((block) => block.name === 'music.pitch')
    .map((block) => block.slots?.pitch);
}

test('a D minor song spells its leading note do sharp and its sixth ti flat', async () => {
  const base = await startEmpty();

  importInto(base, D_MINOR_SONG);

  expect(pitchesOf(base)).toEqual([
    { name: 'do#', octave: 4 },
    { name: 're', octave: 4 },
    { name: 'tib', octave: 4 },
  ]);
});

test('"Every tool that writes blocks undoes in one step": one undo takes every imported part back', async () => {
  const base = await startEmpty();
  const before = base.program.read();

  importInto(base, D_MINOR_SONG);
  base.program.undo();

  expect(base.program.read().blocks).toEqual(before.blocks);
  expect(base.program.canUndo()).toBe(false);
});

// Middle C held for a half note under E4 and then G4, each a quarter note.
const LONG_UNDER_SHORT = oneTrackFile([
  ...[0, 0x90, 60, 100, 0, 0x90, 64, 100],
  ...[0x83, 0x60, 0x80, 64, 0, 0, 0x90, 67, 100],
  ...[0x83, 0x60, 0x80, 67, 0, 0, 0x80, 60, 0],
]);

test('a long note under two short ones is held across them by a tie, not struck again', async () => {
  const base = await startEmpty();
  importInto(base, LONG_UNDER_SHORT);

  const result = await runHeadless(base.runParts, { seed: 1 });

  const played = result.messages.filter((message) => message.name === 'music.notePlayed');
  const held = played.map((message) => listIn(message.data, 'heldHz'));
  expect(held).toEqual([[], [expect.closeTo(261.63, 1)]]);
});

// A piano track: C3 held for a whole note under E4 and G4 struck four times, a quarter note each.
// After two quarter notes the tempo drops from 120 (the MIDI start) to 60, 1 000 000 microseconds.
const HELD_BASS = oneTrackFile([
  ...[0, 0xff, 0x03, 5, ...new TextEncoder().encode('Piano')],
  ...[0, 0x90, 48, 100, 0, 0x90, 64, 100, 0, 0x90, 67, 100],
  ...[0x83, 0x60, 0x80, 64, 0, 0, 0x80, 67, 0, 0, 0x90, 64, 100, 0, 0x90, 67, 100],
  ...[0x83, 0x60, 0xff, 0x51, 3, 0x0f, 0x42, 0x40],
  ...[0, 0x80, 64, 0, 0, 0x80, 67, 0, 0, 0x90, 64, 100, 0, 0x90, 67, 100],
  ...[0x83, 0x60, 0x80, 64, 0, 0, 0x80, 67, 0, 0, 0x90, 64, 100, 0, 0x90, 67, 100],
  ...[0x83, 0x60, 0x80, 64, 0, 0, 0x80, 67, 0, 0, 0x80, 48, 0],
]);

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

// Each sound as the listener hears it, "start length hertz" in seconds, in time order.
async function heardNotes(base: TestBase): Promise<string[]> {
  const result = await runHeadless(base.runParts, { seed: 1 });
  expect(result.errors).toEqual([]);
  const heard: Heard[] = [];
  const played = result.messages.filter((message) => message.name === 'music.notePlayed');
  for (const message of played) hearNote(heard, message.data);
  return heard
    .map(
      (sound) =>
        `${sound.start.toFixed(3)} ${(sound.end - sound.start).toFixed(3)} ${sound.hz.toFixed(1)}`,
    )
    .toSorted();
}

test('a held bass note under repeated chords is held once, in its own voice, in time through a tempo change', async () => {
  const base = await startEmpty();

  importInto(base, HELD_BASS);

  const starts = base.program.read().stacks.map((stack) => base.program.read().blocks[stack.top]);
  expect(starts.map((block) => block?.slots?.name)).toEqual(['Piano', 'Piano 2']);
  expect(await heardNotes(base)).toEqual([
    '0.000 0.500 329.6',
    '0.000 0.500 392.0',
    '0.000 3.000 130.8',
    '0.500 0.500 329.6',
    '0.500 0.500 392.0',
    '1.000 1.000 329.6',
    '1.000 1.000 392.0',
    '2.000 1.000 329.6',
    '2.000 1.000 392.0',
  ]);
});

// Projects the MIDI exporter writes, then MIDI Import reads back: the same notes must sound at the same times.
const ROUND_TRIPS = ['export-song.json', 'music-tempo-changes.json', 'frere-jacques-round.json'];

test.each(ROUND_TRIPS)(
  '%s exported as MIDI and imported again plays the same notes at the same times',
  async (project) => {
    const { base: original } = await startExportBase(project);
    const file = await exportWith(original, 'export-midi.midi');
    const imported = await startEmpty();

    importInto(imported, file.bytes);

    expect(await playedNotes(imported)).toEqual(await playedNotes(original));
  },
);
