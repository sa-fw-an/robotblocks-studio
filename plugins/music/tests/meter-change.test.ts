import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import barCount from '../blocks/bar-count';
import beatCount from '../blocks/beat-count';
import note from '../blocks/note';
import noteCount from '../blocks/note-count';
import onEveryBeat from '../blocks/on-every-beat';
import onStrongBeat from '../blocks/on-strong-beat';
import pickup from '../blocks/pickup';
import rhythm from '../blocks/rhythm';
import setMeter from '../blocks/set-meter';
import tuplet from '../blocks/tuplet';
import { makeFakeWorld, mouthOf, runBlock, runInside } from './fake-world';
import type { FakeWorld } from './fake-world';

const ACTIONS = { 'logic.action': [{ id: 'act1', slots: { name: 'Clap' } }] };
const THREE_FOUR = { beats: 3, value: '1/4' };
// At 90 quarter notes a minute, one 1/4 beat lasts 2/3 of a second.
const BEAT_SECONDS = 2 / 3;

function playNotes(world: FakeWorld, count: number, value = '1/4') {
  for (let played = 0; played < count; played++) runBlock(note, world, { value });
}

// The bar and the beat the thread is on now.
function placeIn(world: FakeWorld) {
  return { bar: runBlock(barCount, world), beat: runBlock(beatCount, world) };
}

function beatsAt(times: readonly number[]): number[] {
  return times.map((time) => Math.round((time / BEAT_SECONDS) * 100) / 100);
}

test('two bars of 4/4, then 3/4, is beat 1 of bar 3, and later bars have 3 beats', () => {
  const world = makeFakeWorld();
  playNotes(world, 8);

  runBlock(setMeter, world, THREE_FOUR);

  expect(placeIn(world)).toEqual({ bar: 3, beat: makeFraction(1, 1) });
  playNotes(world, 4);
  expect(placeIn(world)).toEqual({ bar: 4, beat: makeFraction(2, 1) });
});

test('a meter change part way through a bar starts a new bar, and the short bar still counts', () => {
  const world = makeFakeWorld();
  playNotes(world, 5);

  runBlock(setMeter, world, THREE_FOUR);

  expect(placeIn(world)).toEqual({ bar: 3, beat: makeFraction(1, 1) });
});

test('bars add up over several meter changes', () => {
  const world = makeFakeWorld();
  playNotes(world, 4);
  runBlock(setMeter, world, THREE_FOUR);
  playNotes(world, 6);
  runBlock(setMeter, world, { beats: 6, value: '1/8' });
  playNotes(world, 7, '1/8');

  expect(placeIn(world)).toEqual({ bar: 5, beat: makeFraction(2, 1) });
});

test('setting the same meter again does not cut the bar short', () => {
  const world = makeFakeWorld();
  playNotes(world, 5);

  runBlock(setMeter, world, { beats: 4, value: '1/4' });

  expect(placeIn(world)).toEqual({ bar: 2, beat: makeFraction(2, 1) });
});

test('a meter change during the pickup still counts from the end of the pickup', () => {
  const world = makeFakeWorld();
  runBlock(pickup, world, { length: makeFraction(1, 2) });
  playNotes(world, 1);

  runBlock(setMeter, world, THREE_FOUR);

  expect(placeIn(world)).toEqual({ bar: 0, beat: makeFraction(0, 1) });
  playNotes(world, 2);
  expect(placeIn(world)).toEqual({ bar: 1, beat: makeFraction(2, 1) });
});

test('on strong beat 1 starts at the meter change, then every 3 beats', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(onStrongBeat, world, { beat: 1, action: 'Clap' });
  playNotes(world, 4);
  runBlock(setMeter, world, THREE_FOUR);
  playNotes(world, 4);

  expect(beatsAt(world.ran.map((ran) => ran.runTime))).toEqual([0, 4, 7]);
});

test('a strong beat past the end of the bar keeps its count of beats over a meter change', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(onStrongBeat, world, { beat: 5, action: 'Clap' });
  playNotes(world, 4);
  runBlock(setMeter, world, THREE_FOUR);
  playNotes(world, 6);

  expect(beatsAt(world.ran.map((ran) => ran.runTime))).toEqual([4, 9]);
});

test('a beat cut short by a meter change counts as a beat, so the count stays on whole beats', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(onStrongBeat, world, { beat: 5, action: 'Clap' });
  playNotes(world, 1, '1/8');
  runBlock(setMeter, world, THREE_FOUR);
  playNotes(world, 4);

  expect(beatsAt(world.ran.map((ran) => ran.runTime))).toEqual([3.5]);
});

test('on every beat counts its beats from the meter change', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(onEveryBeat, world, { action: 'Clap' });
  playNotes(world, 1, '1/8');
  runBlock(setMeter, world, THREE_FOUR);
  runBlock(note, world, { value: '1/2' });

  expect(beatsAt(world.started.map((started) => started.runTime))).toEqual([0, 0.5, 1.5]);
});

test('a meter change inside a tuplet starts the new bar where the tuplet starts', () => {
  const quarter = mouthOf([note, { value: '1/4' }]);
  const world = makeFakeWorld({
    mouths: [
      function* (ctx) {
        yield* quarter(ctx);
        yield* quarter(ctx);
        yield* runInside(setMeter, ctx, THREE_FOUR);
        return yield* quarter(ctx);
      },
    ],
  });
  runBlock(rhythm, world, { count: 4, value: '1/4' });

  runBlock(tuplet, world, { value: '1/4' });

  expect(placeIn(world)).toEqual({ bar: 2, beat: makeFraction(2, 1) });
});

test('counting an action’s notes leaves the bars as they were', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  playNotes(world, 5);
  world.ctx.runStack = function* () {
    yield* runInside(setMeter, world.ctx, THREE_FOUR);
    return undefined;
  };

  runBlock(noteCount, world, { action: 'Clap' });

  expect(placeIn(world)).toEqual({ bar: 2, beat: makeFraction(2, 1) });
});
