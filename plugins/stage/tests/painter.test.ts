// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import type { StageDrawing, StageSprite, StageSpriteLayer } from '../services';
import type { FindImage } from '../paint-sprites';
import { makeStagePainter } from '../stage-painter';
import {
  addDrawing,
  listenToPicture,
  makePicture,
  placeSprite,
  setBackground,
  setGrid,
  setMiddle,
  spriteImages,
} from '../stage-picture';
import type { SpriteImage } from '../sprite-frames';
import { callNames, makeFakeContext } from './fake-context';

const WHITE = { hue: 0, shade: 100, grey: 0 };
const PEN = { color: { hue: 40, shade: 50, grey: 100 }, translucency: 0, size: 2 };
const TURTLE_COUNT = 50;
const FRAME_COUNT = 60;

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

function spriteOf(image: string, size: number, layer: StageSpriteLayer): StageSprite {
  return { image, at: { x: 0, y: 0 }, heading: 0, size, layer };
}

const LOADED: SpriteImage = { image: new Image(), width: 40, height: 40 };

function startPainter(findImage: FindImage = () => LOADED) {
  const picture = makePicture();
  const backdropContext = makeFakeContext();
  const drawingContext = makeFakeContext();
  const spriteContext = makeFakeContext();
  const painter = makeStagePainter({
    picture,
    backdropContext,
    drawingContext,
    spriteContext,
    findDefaultBackground: () => WHITE,
    isMotionReduced: () => false,
    findImage,
  });
  painter.resize(1200, 900);
  backdropContext.calls.length = 0;
  drawingContext.calls.length = 0;
  return { picture, painter, backdropContext, drawingContext, spriteContext };
}

function countOf(names: string[], wanted: string): number {
  return names.filter((name) => name === wanted).length;
}

test('a usual frame paints only the drawings that are new since the last frame', () => {
  const { picture, painter, drawingContext } = startPainter();
  addDrawing(picture, lineFrom(0));
  painter.paint(0);
  drawingContext.calls.length = 0;

  addDrawing(picture, lineFrom(10));
  painter.paint(0);

  const names = callNames(drawingContext);
  expect(countOf(names, 'stroke')).toBe(1);
  expect(names).not.toContain('fillRect');
});

test('a new grid or background paints only the backdrop, and leaves every drawing as it is', () => {
  const { picture, painter, backdropContext, drawingContext } = startPainter();
  addDrawing(picture, lineFrom(0));
  addDrawing(picture, lineFrom(10));
  painter.paint(0);
  drawingContext.calls.length = 0;

  setGrid(picture, 'cartesian');
  setBackground(picture, WHITE);
  painter.paint(0);

  expect(callNames(backdropContext)).toContain('fillRect');
  expect(countOf(callNames(drawingContext), 'stroke')).toBe(0);
});

test('repainting the backdrop paints it again, and leaves every drawing as it is', () => {
  const { picture, painter, backdropContext, drawingContext } = startPainter();
  addDrawing(picture, lineFrom(0));
  painter.paint(0);
  backdropContext.calls.length = 0;
  drawingContext.calls.length = 0;

  painter.repaintBackdrop();

  expect(callNames(backdropContext)).toContain('fillRect');
  expect(countOf(callNames(drawingContext), 'stroke')).toBe(0);
});

test('a scroll clears the drawing canvas and paints every drawing again where it now is', () => {
  const { picture, painter, drawingContext } = startPainter();
  addDrawing(picture, lineFrom(0));
  addDrawing(picture, lineFrom(10));
  painter.paint(0);
  drawingContext.calls.length = 0;

  setMiddle(picture, { x: 50, y: 0 });
  painter.paint(0);

  const names = callNames(drawingContext);
  expect(names).toContain('clearRect');
  expect(countOf(names, 'stroke')).toBe(2);
});

test('"The stage window is resized mid-run": the drawing is painted again at the new size', () => {
  const { picture, painter, backdropContext, drawingContext } = startPainter();
  addDrawing(picture, lineFrom(0));
  painter.paint(0);
  drawingContext.calls.length = 0;

  painter.resize(600, 450);

  expect(backdropContext.calls).toContain('fillRect(0, 0, 600, 450)');
  expect(drawingContext.calls).toContain('setTransform(0.5, 0, 0, -0.5, 300, 225)');
  expect(countOf(callNames(drawingContext), 'stroke')).toBe(1);
});

test('a growing line is painted on the sprite canvas, so the drawing canvas never keeps it', () => {
  const { picture, painter, drawingContext, spriteContext } = startPainter();

  const growing: StageDrawing = {
    kind: 'line',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: 10 },
    ],
    pen: PEN,
    owner: 's1',
    isGrowing: true,
  };
  addDrawing(picture, growing);
  painter.paint(0);

  expect(countOf(callNames(spriteContext), 'stroke')).toBe(1);
  expect(countOf(callNames(drawingContext), 'stroke')).toBe(0);
});

test('sprites are painted on their own canvas, on top of the drawing', () => {
  const { picture, painter, spriteContext } = startPainter();
  placeSprite(picture, 'stack-1', spriteOf('turtle.svg', 40, 'actor'), 0);

  painter.paint(0);

  expect(callNames(spriteContext)).toContain('drawImage');
});

test('a turtle is painted over a picture shown after it, and turtles keep their age order', () => {
  const { picture, painter, spriteContext } = startPainter();
  placeSprite(picture, 'turtle.s1', spriteOf('turtle.svg', 40, 'actor'), 0);
  placeSprite(picture, 'media.s1.1', spriteOf('big.png', 800, 'scene'), 0);
  placeSprite(picture, 'turtle.s2', spriteOf('turtle.svg', 60, 'actor'), 0);

  painter.paint(0);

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

// A frame's time grows with what it paints, so the paint calls are counted, not timed.
// Counts give the same answer on a busy computer; the e2e test times the real page.
test('"50 turtles drawing together stay under about 16 ms per screen frame" (paint calls counted per frame)', () => {
  const { picture, painter, drawingContext, spriteContext } = startPainter();
  const linesPerFrame: number[] = [];
  const spritesPerFrame: number[] = [];
  for (let frame = 0; frame < FRAME_COUNT; frame++) {
    drawingContext.calls.length = 0;
    spriteContext.calls.length = 0;
    for (let turtle = 0; turtle < TURTLE_COUNT; turtle++) {
      addDrawing(picture, lineFrom(turtle));
      const sprite = { ...spriteOf('turtle.svg', 40, 'actor'), at: { x: turtle, y: frame } };
      placeSprite(picture, `stack-${turtle}`, { ...sprite, heading: frame }, 0);
    }
    painter.paint(0);
    linesPerFrame.push(countOf(callNames(drawingContext), 'stroke'));
    spritesPerFrame.push(countOf(callNames(spriteContext), 'drawImage'));
  }

  expect(linesPerFrame).toEqual(Array(FRAME_COUNT).fill(TURTLE_COUNT));
  expect(spritesPerFrame).toEqual(Array(FRAME_COUNT).fill(TURTLE_COUNT));
});

test('a sprite keeps its last loaded picture while its new ones load, so it never blinks', () => {
  const loaded = new Map([['one', LOADED]]);
  const { picture, painter, spriteContext } = startPainter((url) => loaded.get(url));
  placeSprite(picture, 'turtle.s1', spriteOf('one', 40, 'actor'), 0);
  painter.paint(0);

  // Two new pictures come before the first of them has loaded.
  placeSprite(picture, 'turtle.s1', spriteOf('two', 40, 'actor'), 1);
  painter.paint(1);
  placeSprite(picture, 'turtle.s1', spriteOf('three', 40, 'actor'), 2);
  painter.paint(2);
  const second = { ...LOADED, image: new Image() };
  loaded.set('two', second);
  painter.paint(3);

  const drawn = spriteContext.drawnImages;
  expect(drawn).toHaveLength(4);
  expect(drawn[2]).toBe(LOADED.image);
  expect(drawn[3]).toBe(second.image);
  expect([...spriteImages(picture)]).toEqual(['three', 'two']);
});
