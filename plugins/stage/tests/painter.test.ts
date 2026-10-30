// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import type { StageDrawing } from '../services';
import { makeStagePainter } from '../stage-painter';
import { addDrawing, listenToPicture, makePicture, placeSprite, setGrid } from '../stage-picture';
import { callNames, makeFakeContext } from './fake-context';

const WHITE = { hue: 0, shade: 100, grey: 0 };
const PEN = { color: { hue: 40, shade: 50, grey: 100 }, translucency: 0, size: 2 };
const TURTLE_COUNT = 50;
const FRAME_COUNT = 60;
const FRAME_BUDGET_MS = 16;

function lineFrom(x: number): StageDrawing {
  return {
    kind: 'line',
    points: [
      { x, y: 0 },
      { x, y: 10 },
    ],
    pen: PEN,
  };
}

function startPainter() {
  const picture = makePicture();
  const drawingContext = makeFakeContext();
  const spriteContext = makeFakeContext();
  const image = new Image();
  const painter = makeStagePainter({
    picture,
    drawingContext,
    spriteContext,
    findDefaultBackground: () => WHITE,
    findImage: () => ({ image, width: 40, height: 40 }),
  });
  painter.resize(1200, 900);
  drawingContext.calls.length = 0;
  return { picture, painter, drawingContext, spriteContext };
}

function countOf(names: string[], wanted: string): number {
  return names.filter((name) => name === wanted).length;
}

test('a usual frame paints only the drawings that are new since the last frame', () => {
  const { picture, painter, drawingContext } = startPainter();
  addDrawing(picture, lineFrom(0));
  painter.paint();
  drawingContext.calls.length = 0;

  addDrawing(picture, lineFrom(10));
  painter.paint();

  const names = callNames(drawingContext);
  expect(countOf(names, 'stroke')).toBe(1);
  expect(names).not.toContain('fillRect');
});

test('a new grid paints the whole picture again: backdrop, then every drawing', () => {
  const { picture, painter, drawingContext } = startPainter();
  addDrawing(picture, lineFrom(0));
  addDrawing(picture, lineFrom(10));
  painter.paint();
  drawingContext.calls.length = 0;

  setGrid(picture, 'cartesian');
  painter.paint();

  const names = callNames(drawingContext);
  expect(names[1]).toBe('fillRect');
  expect(countOf(names, 'stroke')).toBe(2 + 2);
});

test('"The stage window is resized mid-run": the drawing is painted again at the new size', () => {
  const { picture, painter, drawingContext } = startPainter();
  addDrawing(picture, lineFrom(0));
  painter.paint();
  drawingContext.calls.length = 0;

  painter.resize(600, 450);

  expect(drawingContext.calls).toContain('fillRect(0, 0, 600, 450)');
  expect(drawingContext.calls).toContain('setTransform(0.5, 0, 0, -0.5, 300, 225)');
  expect(countOf(callNames(drawingContext), 'stroke')).toBe(1);
});

test('sprites are painted on their own canvas, on top of the drawing', () => {
  const { picture, painter, spriteContext } = startPainter();
  placeSprite(picture, 'stack-1', {
    image: 'turtle.svg',
    at: { x: 0, y: 0 },
    heading: 0,
    size: 40,
    layer: 'actor',
  });

  painter.paint();

  expect(callNames(spriteContext)).toContain('drawImage');
});

test('a turtle is painted over a picture shown after it, and turtles keep their age order', () => {
  const { picture, painter, spriteContext } = startPainter();
  const at = { x: 0, y: 0 };
  placeSprite(picture, 'turtle.s1', {
    image: 'turtle.svg',
    at,
    heading: 0,
    size: 40,
    layer: 'actor',
  });
  placeSprite(picture, 'media.s1.1', {
    image: 'big.png',
    at,
    heading: 0,
    size: 800,
    layer: 'scene',
  });
  placeSprite(picture, 'turtle.s2', {
    image: 'turtle.svg',
    at,
    heading: 0,
    size: 60,
    layer: 'actor',
  });

  painter.paint();

  const drawn = spriteContext.calls.filter((call) => call.startsWith('drawImage'));
  expect(drawn).toEqual([
    'drawImage(-400, -400, 800, 800)',
    'drawImage(-20, -20, 40, 40)',
    'drawImage(-30, -30, 60, 60)',
  ]);
});

test('many changes in one frame tell the painter once', async () => {
  const picture = makePicture();
  let heardCount = 0;
  listenToPicture(picture, () => {
    heardCount += 1;
  });

  for (let x = 0; x < TURTLE_COUNT; x++) addDrawing(picture, lineFrom(x));
  await Promise.resolve();

  expect(heardCount).toBe(1);
});

test('"50 turtles drawing together stay under about 16 ms per screen frame" (painting work only)', () => {
  const { picture, painter } = startPainter();
  const started = performance.now();
  for (let frame = 0; frame < FRAME_COUNT; frame++) {
    for (let turtle = 0; turtle < TURTLE_COUNT; turtle++) {
      addDrawing(picture, lineFrom(turtle));
      placeSprite(picture, `stack-${turtle}`, {
        image: 'turtle.svg',
        at: { x: turtle, y: frame },
        heading: frame,
        size: 40,
        layer: 'actor',
      });
    }
    painter.paint();
  }
  const msPerFrame = (performance.now() - started) / FRAME_COUNT;

  expect(msPerFrame).toBeLessThan(FRAME_BUDGET_MS);
});
