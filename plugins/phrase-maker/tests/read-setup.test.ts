import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { readSetup } from '../read-setup';
import { makeProject, makeToolProject } from './projects';

const QUARTER = makeFraction(1, 4);

test("an empty Phrase Maker starts with v3's rows: ti, la, sol, mi and re 4 and a snare drum", () => {
  const grid = readSetup(makeToolProject([]), 't1', true);
  expect(grid.rows.map((row) => (row.kind === 'pitch' ? row.pitch.name : row.kind))).toEqual([
    'ti',
    'la',
    'sol',
    'mi',
    're',
    'drum',
  ]);
});

test("an empty Phrase Maker starts with v3's columns: six 1/4 notes and a 1/2 note, none marked", () => {
  const grid = readSetup(makeProject(), undefined, false);
  expect(grid.columns.map((column) => column.value)).toEqual([
    ...Array.from({ length: 6 }, () => QUARTER),
    makeFraction(1, 2),
  ]);
  expect(grid.columns.every((column) => column.marked.length === 0)).toBe(true);
});

test('the pitch, hertz, drum and rhythm blocks inside the tool block set the rows and columns', () => {
  const project = makeToolProject([
    { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
    { name: 'music.hertz', slots: { hz: 392 } },
    { name: 'drums.play-drum', slots: { drum: 'kick' } },
    { name: 'music.rhythm', slots: { count: 2, value: '1/8' } },
  ]);
  const grid = readSetup(project, 't1', true);
  expect(grid.rows).toEqual([
    { kind: 'pitch', pitch: { name: 'sol', octave: 4 } },
    { kind: 'hertz', hertz: 392 },
    { kind: 'drum', drum: 'kick' },
  ]);
  expect(grid.columns.map((column) => column.value)).toEqual([
    makeFraction(1, 8),
    makeFraction(1, 8),
  ]);
});

test('a tuplet fits the rhythms inside it into its value, and a simple tuplet makes its count of notes', () => {
  const project = makeToolProject([
    { name: 'music.tuplet', slots: { value: '1/4' }, inside: { do: 'r1' } },
    { name: 'music.simple-tuplet', slots: { count: 3, value: '1/2' } },
  ]);
  project.blocks.r1 = { name: 'music.rhythm', slots: { count: 3, value: '1/8' } };
  const grid = readSetup(project, 't1', false);
  expect(grid.columns.map((column) => column.value)).toEqual([
    ...Array.from({ length: 3 }, () => makeFraction(1, 12)),
    ...Array.from({ length: 3 }, () => makeFraction(1, 6)),
  ]);
});

test('with the drums plugin off, drum blocks make no rows and the default has no snare', () => {
  const project = makeToolProject([
    { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 5 } } },
    { name: 'drums.play-drum', slots: { drum: 'kick' } },
  ]);
  expect(readSetup(project, 't1', false).rows).toEqual([
    { kind: 'pitch', pitch: { name: 'do', octave: 5 } },
  ]);
  expect(readSetup(makeProject(), undefined, false).rows).toHaveLength(5);
});

test('plugged value blocks are skipped, since working them out needs a run', () => {
  const project = makeToolProject([
    { name: 'music.pitch', slots: { pitch: { block: 'v1' } } },
    { name: 'music.rhythm', slots: { count: { block: 'v2' }, value: '1/4' } },
  ]);
  const grid = readSetup(project, 't1', false);
  expect(grid.rows).toHaveLength(5);
  expect(grid.columns).toHaveLength(7);
});

test('a print block inside the tool block turns the lyrics row on, as in v3', () => {
  const withPrint = makeToolProject([{ name: 'logic.print', slots: { value: 'hello' } }]);
  expect(readSetup(withPrint, 't1', false).hasLyrics).toBe(true);
  expect(readSetup(makeToolProject([]), 't1', false).hasLyrics).toBe(false);
});
