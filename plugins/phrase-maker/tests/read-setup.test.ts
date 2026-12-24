import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { readSetup } from '../read-setup';
import { makeProject, makeToolProject } from './projects';

const QUARTER = makeFraction(1, 4);
const WITH_DRUMS = { hasDrums: true, hasTurtle: false };
const NO_DRUMS = { hasDrums: false, hasTurtle: false };

test('an empty Phrase Maker starts with five rows: ti, la, sol, mi and re 4 and a snare drum', () => {
  const grid = readSetup(makeToolProject([]), 't1', WITH_DRUMS);
  expect(grid.rows.map((row) => (row.kind === 'pitch' ? row.pitch.name : row.kind))).toEqual([
    'ti',
    'la',
    'sol',
    'mi',
    're',
    'drum',
  ]);
});

test('an empty Phrase Maker starts with seven columns: six 1/4 notes and a 1/2 note, none marked', () => {
  const grid = readSetup(makeProject(), undefined, NO_DRUMS);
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
  const grid = readSetup(project, 't1', WITH_DRUMS);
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
  const grid = readSetup(project, 't1', NO_DRUMS);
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
  expect(readSetup(project, 't1', NO_DRUMS).rows).toEqual([
    { kind: 'pitch', pitch: { name: 'do', octave: 5 } },
  ]);
  expect(readSetup(makeProject(), undefined, NO_DRUMS).rows).toHaveLength(5);
});

test('plugged value blocks are skipped, since working them out needs a run', () => {
  const project = makeToolProject([
    { name: 'music.pitch', slots: { pitch: { block: 'v1' } } },
    { name: 'music.rhythm', slots: { count: { block: 'v2' }, value: '1/4' } },
  ]);
  const grid = readSetup(project, 't1', NO_DRUMS);
  expect(grid.rows).toHaveLength(5);
  expect(grid.columns).toHaveLength(7);
});

test('a print block inside the tool block turns the lyrics row on', () => {
  const withPrint = makeToolProject([{ name: 'logic.print', slots: { value: 'hello' } }]);
  expect(readSetup(withPrint, 't1', NO_DRUMS).hasLyrics).toBe(true);
  expect(readSetup(makeToolProject([]), 't1', NO_DRUMS).hasLyrics).toBe(false);
});

test('drawing blocks with plain numbers make drawing rows when the turtle plugin is on', () => {
  const project = makeToolProject([
    { name: 'turtle.forward', slots: { steps: 50 } },
    { name: 'turtle.arc', slots: { angle: 90, radius: { block: 'v1' } } },
    { name: 'turtle.set-xy', slots: { x: 10, y: -20 } },
  ]);
  expect(readSetup(project, 't1', { hasDrums: false, hasTurtle: true }).rows).toEqual([
    { kind: 'drawing', command: 'forward', values: { steps: 50 } },
    { kind: 'drawing', command: 'set-xy', values: { x: 10, y: -20 } },
  ]);
  expect(readSetup(project, 't1', NO_DRUMS).rows).toHaveLength(5);
});

test('a repeat with a plain number gives its note values that many times, and no rows', () => {
  const project = makeToolProject([
    { name: 'logic.repeat', slots: { times: 3 }, inside: { do: 'p1' } },
  ]);
  project.blocks.p1 = {
    name: 'music.pitch',
    slots: { pitch: { name: 'do', octave: 4 } },
    next: 'r1',
  };
  project.blocks.r1 = { name: 'music.rhythm', slots: { count: 1, value: '1/8' } };
  const grid = readSetup(project, 't1', NO_DRUMS);
  expect(grid.rows.map((row) => row.kind === 'pitch' && row.pitch.name)).toEqual([
    'ti',
    'la',
    'sol',
    'mi',
    're',
  ]);
  expect(grid.columns.map((column) => column.value)).toEqual(
    Array.from({ length: 3 }, () => makeFraction(1, 8)),
  );
});

test('a repeat of 1000 inside a repeat of 1000 gives at most 256 note values, so the page never freezes', () => {
  const project = makeToolProject([
    { name: 'logic.repeat', slots: { times: 1000 }, inside: { do: 'inner' } },
  ]);
  project.blocks.inner = { name: 'logic.repeat', slots: { times: 1000 }, inside: { do: 'r1' } };
  project.blocks.r1 = { name: 'music.rhythm', slots: { count: 1, value: '1/8' } };

  expect(readSetup(project, 't1', NO_DRUMS).columns).toHaveLength(256);
});

test.each(['music.rhythm', 'music.simple-tuplet'])(
  '%s with a count of a million gives at most 1,000 columns, so the page never freezes',
  (name) => {
    const project = makeToolProject([{ name, slots: { count: 1_000_000, value: '1/8' } }]);

    expect(readSetup(project, 't1', NO_DRUMS).columns).toHaveLength(1000);
  },
);
