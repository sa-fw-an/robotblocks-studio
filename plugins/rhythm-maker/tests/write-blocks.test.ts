import { readFileSync } from 'node:fs';
import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Ruler } from '../rulers';
import {
  makeDrumMachineStep,
  makeRhythmsStep,
  mergedValues,
  placeFor,
  runsOf,
} from '../write-blocks';
import { makeProject } from './projects';

const QUARTER = makeFraction(1, 4);
const HALF = makeFraction(1, 2);
const WORDS = { rhythm: 'rhythm', drumAction: '{drum} action' };

// A snare that plays two 1/4 notes then rests for a 1/2 note, and a kick on each 1/2 note.
const RULERS: Ruler[] = [
  {
    drum: 'snare',
    cells: [
      { value: QUARTER, isRest: false },
      { value: QUARTER, isRest: false },
      { value: HALF, isRest: true },
    ],
  },
  {
    drum: 'kick',
    cells: [
      { value: HALF, isRest: false },
      { value: HALF, isRest: false },
    ],
  },
];

function readGolden(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`golden/${name}`, import.meta.url), 'utf8'));
}

function toolProject() {
  return makeProject({ t1: { name: 'rhythm-maker.rhythm-maker' } });
}

test('"Save rhythms" writes these blocks: one action of rhythm blocks merged from every ruler (golden)', () => {
  const project = toolProject();
  const step = makeRhythmsStep(project, RULERS, WORDS, placeFor(project, 't1'));
  expect(step).toEqual(readGolden('save-rhythms.json'));
});

test('"Save drum machine" writes these blocks: an action for each drum, with repeats and rests (golden)', () => {
  const project = toolProject();
  const step = makeDrumMachineStep(project, RULERS, WORDS, placeFor(project, 't1'));
  expect(step).toEqual(readGolden('save-drum-machine.json'));
});

test('two rulers of the same drum get two action names, so each call finds one action', () => {
  const twoKicks = [RULERS[1], RULERS[1]].flatMap((ruler) => ruler ?? []);
  const project = makeProject({ a1: { name: 'logic.action', slots: { name: 'kick action' } } });
  const step = makeDrumMachineStep(project, twoKicks, WORDS, { x: 0, y: 0 });
  const names = step.changes.flatMap((change) =>
    change.kind === 'addBlock' && change.block.name === 'logic.action'
      ? [change.block.slots?.name]
      : [],
  );
  expect(names).toEqual(['kick action1', 'kick action2']);
});

test('pieces in a row with the same length and rest count as one run', () => {
  expect(runsOf(RULERS[0]?.cells ?? [])).toEqual([
    { count: 2, value: QUARTER, isRest: false },
    { count: 1, value: HALF, isRest: true },
  ]);
});

test('merging rulers keeps every place any ruler splits, as v3 does', () => {
  const triplet: Ruler = {
    drum: 'tom',
    cells: Array.from({ length: 3 }, () => ({ value: makeFraction(1, 3), isRest: false })),
  };
  expect(mergedValues([RULERS[1] ?? triplet, triplet])).toEqual([
    makeFraction(1, 3),
    makeFraction(1, 6),
    makeFraction(1, 6),
    makeFraction(1, 3),
  ]);
});

test('the actions go beside the tool block, or near the corner when no block opened the tool', () => {
  expect(placeFor(makeProject(), undefined)).toEqual({ x: 40, y: 40 });
});
