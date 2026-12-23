import { readFileSync } from 'node:fs';
import { makeFraction } from '@rbs/plugin-api';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Grid } from '../grid';
import { makeSaveStep, spellPitchRows } from '../write-blocks';
import { F_MAJOR_KEY, movableDoSemitones, PITCHES } from './pitches-stand-in';
import { makeProject, makeToolProject } from './projects';

// New ids get no random letters here, so the tests know them.
beforeEach(() => {
  vi.spyOn(crypto, 'getRandomValues').mockReturnValue(new Uint8Array());
});

afterEach(() => {
  vi.restoreAllMocks();
});

// A melody, a chord with a drum, a silent column, and a note of a triplet.
const GRID: Grid = {
  rows: [
    { kind: 'pitch', pitch: { name: 'sol', octave: 4 } },
    { kind: 'pitch', pitch: { name: 'mi', octave: 4 } },
    { kind: 'drum', drum: 'kick' },
  ],
  columns: [
    { value: makeFraction(1, 4), marked: [0] },
    { value: makeFraction(1, 4), marked: [1, 2] },
    { value: makeFraction(1, 8), marked: [] },
    { value: makeFraction(1, 12), marked: [0] },
  ],
  hasLyrics: false,
};

function readGolden(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`golden/${name}`, import.meta.url), 'utf8'));
}

test('"save as action" writes these blocks: an action of notes holding pitches, drums or a rest (golden)', () => {
  const project = makeToolProject([]);
  const step = makeSaveStep(project, GRID, 'action', { toolBlock: 't1' });
  expect(step).toEqual(readGolden('save-as-action.json'));
});

test('saving is one edit step from the tool, so one undo takes it all back', () => {
  const step = makeSaveStep(makeProject(), GRID, 'action', {});
  expect(step.source).toBe('tool');
  expect(step.changes.filter((change) => change.kind === 'addStack')).toHaveLength(1);
});

test('a taken action name gets a number, and taken ids are skipped', () => {
  const project = makeProject({
    pm1: { name: 'logic.action', slots: { name: 'Action' } },
    pm2: { name: 'logic.action', slots: { name: 'action1' } },
  });
  const step = makeSaveStep(project, GRID, 'action', {});
  expect(step.changes).toContainEqual({
    kind: 'addBlock',
    id: 'pm3',
    block: { name: 'logic.action', slots: { name: 'action2' }, inside: { do: 'pm4' } },
  });
});

test('the action goes beside the tool block', () => {
  const step = makeSaveStep(makeToolProject([]), GRID, 'action', { toolBlock: 't1' });
  expect(step.changes.at(-1)).toMatchObject({ kind: 'addStack', stack: { x: 420, y: 60 } });
});

test('with lyrics on, each note ends with a print block of its words, or "..." without any', () => {
  const grid: Grid = {
    rows: [{ kind: 'pitch', pitch: { name: 'sol', octave: 4 } }],
    columns: [
      { value: makeFraction(1, 4), marked: [0], lyric: 'twin' },
      { value: makeFraction(1, 4), marked: [] },
    ],
    hasLyrics: true,
  };
  const step = makeSaveStep(makeProject(), grid, 'action', {});
  const added = step.changes.flatMap((change) => (change.kind === 'addBlock' ? [change] : []));
  const printed = added.filter((change) => change.block.name === 'logic.print');
  expect(printed.map((change) => change.block.slots)).toEqual([
    { value: 'twin' },
    { value: '...' },
  ]);
  const sung = added.find((change) => change.block.name === 'music.pitch');
  expect(sung?.block.next).toBe(printed[0]?.id);
});

test('a drawing row saves as its turtle block, with its numbers in the slots', () => {
  const grid: Grid = {
    rows: [{ kind: 'drawing', command: 'set-xy', values: { x: 10, y: -20 } }],
    columns: [{ value: makeFraction(1, 4), marked: [0] }],
    hasLyrics: false,
  };
  const step = makeSaveStep(makeProject(), grid, 'action', {});
  expect(step.changes).toContainEqual({
    kind: 'addBlock',
    id: 'pm3',
    block: { name: 'turtle.set-xy', slots: { x: 10, y: -20 } },
  });
});

test('in F major a black-key row is saved as B flat, not A sharp or la sharp', () => {
  const grid: Grid = {
    rows: [{ kind: 'pitch', pitch: { name: 'la#', octave: 4 } }],
    columns: [],
    hasLyrics: false,
  };

  expect(spellPitchRows(grid, PITCHES, F_MAJOR_KEY).rows).toEqual([
    { kind: 'pitch', pitch: { name: 'Bb', octave: 4 } },
  ]);
});

test('with movable do on, each saved pitch row plays the pitch the tool previewed', () => {
  const spelled = spellPitchRows(GRID, PITCHES, F_MAJOR_KEY);

  const played = spelled.rows.flatMap((row) =>
    row.kind === 'pitch' ? [movableDoSemitones(row.pitch)] : [],
  );
  // The tool previews sol 4 and mi 4 as fixed do: G4 and E4, 55 and 52 semitones above C0.
  expect(played).toEqual([55, 52]);
});
