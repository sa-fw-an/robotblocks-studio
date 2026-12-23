import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import colorValue from '../blocks/color';
import forward from '../blocks/forward';
import greyValue from '../blocks/grey';
import penBlue from '../blocks/pen-blue';
import penColor from '../blocks/pen-color';
import penDown from '../blocks/pen-down';
import penGreen from '../blocks/pen-green';
import penRed from '../blocks/pen-red';
import penUp from '../blocks/pen-up';
import setColor from '../blocks/set-color';
import setFont from '../blocks/set-font';
import setGrey from '../blocks/set-grey';
import setHue from '../blocks/set-hue';
import setPenSize from '../blocks/set-pen-size';
import setShade from '../blocks/set-shade';
import setTranslucency from '../blocks/set-translucency';
import shadeValue from '../blocks/shade';
import write from '../blocks/write';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import { drawingsOn, linesOn } from './fake-stage';

function startThread() {
  const run = makeFakeRun();
  return { run, thread: makeFakeThread(run) };
}

test("a line is drawn with the turtle's pen: colour, size and translucency", () => {
  const { run, thread } = startThread();
  runBlock(setHue, thread, { hue: 70 });
  runBlock(setShade, thread, { shade: 30 });
  runBlock(setGrey, thread, { grey: 80 });
  runBlock(setPenSize, thread, { size: 12 });
  runBlock(setTranslucency, thread, { translucency: 25 });

  runBlock(forward, thread, { steps: 10 });

  expect(drawingsOn(run.stage)[0]).toMatchObject({
    kind: 'line',
    pen: { color: { hue: 70, shade: 30, grey: 80 }, size: 12, translucency: 25 },
  });
});

test('set colour reads its slot through the stage and sets hue, shade and grey', () => {
  const { thread } = startThread();

  runBlock(setColor, thread, { color: { hue: 40, shade: 20, grey: 60 } });

  expect([colorValue, shadeValue, greyValue].map((block) => runBlock(block, thread))).toEqual([
    40, 20, 60,
  ]);
});

test('pen colour gives hue, shade and grey together', () => {
  const { thread } = startThread();

  runBlock(setColor, thread, { color: { hue: 40, shade: 20, grey: 60 } });

  expect(runBlock(penColor, thread)).toEqual({ hue: 40, shade: 20, grey: 60 });
});

test("set colour with something that isn't a colour stops with a kind error", () => {
  const { thread } = startThread();

  expect(() => runBlock(setColor, thread, { color: 'nope' })).toThrow(FakeFailure);
  expect(() => runBlock(setColor, thread, { color: 'nope' })).toThrow("ctx.fail('notColor')");
});

test('Hue, shade or grey outside 0 to 100: hue wraps around', () => {
  const { thread } = startThread();

  runBlock(setHue, thread, { hue: 110 });
  expect(runBlock(colorValue, thread)).toBe(10);
  runBlock(setHue, thread, { hue: -10 });

  expect(runBlock(colorValue, thread)).toBe(90);
});

test('Hue, shade or grey outside 0 to 100: shade, grey and translucency are clamped', () => {
  const clampedSlots = [
    setShade.slots?.shade,
    setGrey.slots?.grey,
    setTranslucency.slots?.translucency,
  ];

  for (const slot of clampedSlots) {
    expect(slot).toMatchObject({ rules: { min: 0, max: 100 }, whenBroken: 'fix' });
  }
});

test('pen down after pen up draws again', () => {
  const { run, thread } = startThread();
  runBlock(penUp, thread);
  runBlock(forward, thread, { steps: 10 });

  runBlock(penDown, thread);
  runBlock(forward, thread, { steps: 10 });

  expect(linesOn(run.stage)).toEqual([
    [
      { x: 0, y: 10 },
      { x: 0, y: 20 },
    ],
  ]);
});

test("write books text at the turtle, facing its heading, in the turtle's font", () => {
  const { run, thread } = startThread();
  thread.now = 1.5;
  runBlock(setFont, thread, { font: 'serif' });

  runBlock(write, thread, { text: 'hi', size: 30 });

  expect(run.stage.bookings.at(-1)).toMatchObject({
    at: 1.5,
    kind: 'draw',
    drawing: { kind: 'text', at: { x: 0, y: 0 }, text: 'hi', heading: 0, font: 'serif', size: 30 },
  });
});

test('red, green and blue give each part of the pen colour from 0 to 100', () => {
  const { thread } = startThread();
  // The fake stage's screen colour is red = hue, green = shade, blue = grey, each 0 to 255.
  runBlock(setColor, thread, { color: { hue: 51, shade: 102, grey: 255 } });

  expect([penRed, penGreen, penBlue].map((block) => runBlock(block, thread))).toEqual([
    20, 40, 100,
  ]);
});
