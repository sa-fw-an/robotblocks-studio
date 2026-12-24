import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { readRulers } from '../read-setup';
import { makeProject } from './projects';

const WHOLE = { value: makeFraction(1, 1), isRest: false };

test('an empty Rhythm Maker starts with two rulers: a snare drum and a kick drum, each a whole note', () => {
  expect(readRulers(makeProject(), undefined)).toEqual([
    { sound: 'drums.snare', cells: [WHOLE] },
    { sound: 'drums.kick', cells: [WHOLE] },
  ]);
});

test('each set-drum block inside the tool block makes a ruler, split by the rhythm blocks inside it', () => {
  const project = makeProject({
    t1: { name: 'rhythm-maker.rhythm-maker', inside: { do: 'd1' } },
    d1: { name: 'drums.set-drum', slots: { drum: 'hi-hat' }, inside: { do: 'r1' }, next: 'd2' },
    r1: { name: 'music.rhythm', slots: { count: 2, value: '1/4' }, next: 'r2' },
    r2: { name: 'music.rhythm', slots: { count: 1, value: 0.5 } },
    d2: { name: 'drums.set-drum', slots: { drum: 'kick' } },
  });
  const quarter = { value: makeFraction(1, 4), isRest: false };
  expect(readRulers(project, 't1')).toEqual([
    {
      sound: 'drums.hi-hat',
      cells: [quarter, quarter, { value: makeFraction(1, 2), isRest: false }],
    },
    { sound: 'drums.kick', cells: [WHOLE] },
  ]);
});

test('plugged value blocks and other blocks are skipped, since working them out needs a run', () => {
  const project = makeProject({
    t1: { name: 'rhythm-maker.rhythm-maker', inside: { do: 'd1' } },
    d1: { name: 'drums.set-drum', slots: { drum: { block: 'v1' } }, next: 'p1' },
    p1: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
  });
  expect(readRulers(project, 't1')).toHaveLength(2);
});

test('a repeat with a plain number inside a set-drum adds its pieces that many times', () => {
  const project = makeProject({
    t1: { name: 'rhythm-maker.rhythm-maker', inside: { do: 'd1' } },
    d1: { name: 'drums.set-drum', slots: { drum: 'kick' }, inside: { do: 'l1' } },
    l1: { name: 'logic.repeat', slots: { times: 2 }, inside: { do: 'r1' } },
    r1: { name: 'music.rhythm', slots: { count: 2, value: '1/8' } },
  });
  const eighth = { value: makeFraction(1, 8), isRest: false };
  expect(readRulers(project, 't1')).toEqual([
    { sound: 'drums.kick', cells: [eighth, eighth, eighth, eighth] },
  ]);
});

test('each set-instrument block inside the tool block makes an instrument ruler', () => {
  const project = makeProject({
    t1: { name: 'rhythm-maker.rhythm-maker', inside: { do: 'i1' } },
    i1: {
      name: 'music.set-instrument',
      slots: { instrument: 'sound.violin' },
      inside: { do: 'r1' },
    },
    r1: { name: 'music.rhythm', slots: { count: 2, value: '1/2' } },
  });
  const half = { value: makeFraction(1, 2), isRest: false };
  expect(readRulers(project, 't1')).toEqual([{ sound: 'sound.violin', cells: [half, half] }]);
});

test('a repeat of 1000 inside a repeat of 1000 gives at most 256 pieces, so the page never freezes', () => {
  const project = makeProject({
    t1: { name: 'rhythm-maker.rhythm-maker', inside: { do: 'd1' } },
    d1: { name: 'drums.set-drum', slots: { drum: 'kick' }, inside: { do: 'l1' } },
    l1: { name: 'logic.repeat', slots: { times: 1000 }, inside: { do: 'l2' } },
    l2: { name: 'logic.repeat', slots: { times: 1000 }, inside: { do: 'r1' } },
    r1: { name: 'music.rhythm', slots: { count: 1, value: '1/8' } },
  });

  expect(readRulers(project, 't1')[0]?.cells).toHaveLength(256);
});

test('a rhythm with a count of a million gives at most 256 pieces, so the page never freezes', () => {
  const project = makeProject({
    t1: { name: 'rhythm-maker.rhythm-maker', inside: { do: 'd1' } },
    d1: { name: 'drums.set-drum', slots: { drum: 'kick' }, inside: { do: 'r1' } },
    r1: { name: 'music.rhythm', slots: { count: 1_000_000, value: '1/8' } },
  });

  expect(readRulers(project, 't1')[0]?.cells).toHaveLength(256);
});
