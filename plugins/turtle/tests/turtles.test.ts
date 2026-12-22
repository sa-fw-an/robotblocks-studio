import { expect, test } from 'vitest';
import colorValue from '../blocks/color';
import forward from '../blocks/forward';
import greyValue from '../blocks/grey';
import headingValue from '../blocks/heading';
import penSizeValue from '../blocks/pen-size';
import shadeValue from '../blocks/shade';
import xValue from '../blocks/x';
import yValue from '../blocks/y';
import memory from '../memory';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import { lastSpriteOn, linesOn } from './fake-stage';

test('a new turtle starts at home: centre, heading up, pen size 5, shade 50, grey 100, hue 0', () => {
  const thread = makeFakeThread(makeFakeRun());

  const values = [xValue, yValue, headingValue, penSizeValue, shadeValue, greyValue, colorValue];

  expect(values.map((block) => runBlock(block, thread))).toEqual([0, 0, 0, 5, 50, 100, 0]);
});

test('each new turtle gets the next pen colour: 0, 10, 20…, and the eleventh starts again at 0', () => {
  const run = makeFakeRun();
  const threads = [...Array(11).keys()].map((index) => makeFakeThread(run, `s${index}`));

  const hues = threads.map((thread) => runBlock(colorValue, thread));

  expect(hues).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 0]);
});

test('a thread started for another home stack drives that stack turtle', () => {
  const first = memory.thread;
  const made =
    typeof first === 'function' ? first({ id: 2, name: '', stack: 'h1', home: 's1' }) : first;

  expect(made?.turtle).toBe('s1');
});

test('one turtle per stack: two stacks move two turtles', () => {
  const run = makeFakeRun();
  const first = makeFakeThread(run, 's1');
  const second = makeFakeThread(run, 's2');

  runBlock(forward, first, { steps: 100 });
  runBlock(forward, second, { steps: 30 });

  expect(runBlock(yValue, first)).toBe(100);
  expect(runBlock(yValue, second)).toBe(30);
});

test("A clicked stack's turtle carries on from where it stopped", () => {
  const run = makeFakeRun();
  runBlock(forward, makeFakeThread(run, 's1'), { steps: 100 });

  runBlock(forward, makeFakeThread(run, 's1'), { steps: 50 });

  expect(linesOn(run.stage).at(-1)).toEqual([
    { x: 0, y: 100 },
    { x: 0, y: 150 },
  ]);
});

test("each turtle's sprite has its own id and the picture of its turtle number", () => {
  const run = makeFakeRun();
  runBlock(forward, makeFakeThread(run, 's1'), { steps: 10 });
  const firstPicture = lastSpriteOn(run.stage)?.image;

  runBlock(forward, makeFakeThread(run, 's2'), { steps: 10 });

  const ids = run.stage.bookings.flatMap((booking) =>
    booking.kind === 'showSprite' ? [booking.id] : [],
  );
  expect(ids).toEqual(['turtle.s1', 'turtle.s2']);
  expect(lastSpriteOn(run.stage)?.image).toMatch(/^data:image\/svg\+xml,/);
  expect(lastSpriteOn(run.stage)?.image).not.toBe(firstPicture);
});

test('a thread drives the turtle of its own stack, and starts with no fill, hollow line or wrap block', () => {
  const firstMemory = typeof memory.thread === 'function' ? memory.thread : undefined;

  expect(firstMemory?.({ id: 3, name: '', stack: 's9', home: 's9' })).toEqual({
    turtle: 's9',
    fillParts: null,
    isHollow: false,
    isWrapping: null,
    noteSteps: [],
  });
});

test('shared memory starts with no turtles and no ♪, so Play sends every turtle home', () => {
  expect(memory.shared).toEqual({ turtles: {}, noteMarkEnds: {}, noteMarksMade: 0 });
});

test('the tools see where the turtle a thread drives is, which way it faces and its pen colour', () => {
  const thread = makeFakeThread(makeFakeRun(), 's1');
  runBlock(forward, thread, { steps: 40 });

  const fields = memory.statusFields?.(thread.ctx.memory(memory), thread.ctx.sharedMemory(memory));

  expect(fields).toEqual({
    x: 0,
    y: 40,
    heading: 0,
    penColor: { hue: 0, shade: 50, grey: 100 },
  });
});
