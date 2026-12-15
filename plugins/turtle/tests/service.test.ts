import { expect, test } from 'vitest';
import forward from '../blocks/forward';
import right from '../blocks/right';
import setFont from '../blocks/set-font';
import xValue from '../blocks/x';
import { turtleService } from '../turtle-service';
import { turtlePicture } from '../turtle-picture';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import { lastSpriteOn, linesOn } from './fake-stage';

test("the turtle service reads another stack's turtle: where it is, its heading and its hue", () => {
  const run = makeFakeRun();
  const other = makeFakeThread(run, 's1');
  runBlock(forward, other, { steps: 30 });
  runBlock(right, other, { degrees: 90 });

  const facts = turtleService.read(makeFakeThread(run, 's2').ctx, 's1');

  expect(facts).toEqual({ x: 0, y: 30, heading: 90, hue: 0 });
});

test("the turtle service gives the very picture the stage shows for a turtle's number", () => {
  expect(turtleService.picture(2)).toBe(turtlePicture(2));
  expect(turtleService.picture(0)).toMatch(/^data:image\/svg\+xml,/);
});

test('a turtle that never moved reads as at home', () => {
  const run = makeFakeRun();

  expect(turtleService.read(makeFakeThread(run).ctx, 'quiet')).toEqual({
    x: 0,
    y: 0,
    heading: 0,
    hue: 0,
  });
});

test("driving another stack's turtle moves that turtle, and giving it back moves your own again", () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run, 's1');

  const before = turtleService.drive(thread.ctx, 's2');
  runBlock(forward, thread, { steps: 40 });
  turtleService.drive(thread.ctx, before);

  expect(turtleService.drivenStack(thread.ctx)).toBe('s1');
  expect(runBlock(xValue, thread)).toBe(0);
  expect(turtleService.read(thread.ctx, 's2').y).toBe(40);
});

test('the turtle service gives the pen and font of the turtle this thread drives', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run, 's1');
  runBlock(setFont, thread, { font: 'serif' });

  const { pen, font } = turtleService.writing(thread.ctx);

  expect(font).toBe('serif');
  expect(pen.color).toEqual({ hue: 0, shade: 50, grey: 100 });
});

test("moving another stack's turtle draws its line", () => {
  const run = makeFakeRun();

  turtleService.moveTo(makeFakeThread(run, 's1').ctx, 's2', 50, 0);

  expect(linesOn(run.stage).at(-1)).toEqual([
    { x: 0, y: 0 },
    { x: 50, y: 0 },
  ]);
});

test('setting the shell hue shows the picture with the nearest shell colour', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run, 's1');

  turtleService.setShellHue(thread.ctx, 71);

  expect(lastSpriteOn(run.stage)?.image).toBe(turtlePicture(7));
});

test("the turtle service names a stack's turtle sprite, and finds the stack again from it", () => {
  const id = turtleService.spriteId('s1');

  expect(turtleService.stackOfSprite(id)).toBe('s1');
  expect(turtleService.stackOfSprite('media.s1.1')).toBeUndefined();
});
