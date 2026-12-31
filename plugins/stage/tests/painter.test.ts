// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest';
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
import type { StagePicture } from '../stage-picture';
import type { SpriteImage } from '../sprite-frames';
import { callNames, makeFakeContext } from './fake-context';

const WHITE = { hue: 0, shade: 100, grey: 0 };
const PEN = { color: { hue: 40, shade: 50, grey: 100 }, translucency: 0, size: 2 };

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

const GROWING_LINE: StageDrawing = {
  kind: 'line',
  points: [
    { x: 0, y: 0 },
    { x: 0, y: 10 },
  ],
  pen: PEN,
  owner: 's1',
  isGrowing: true,
};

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

test('a new grid, a new background and a repaint each paint only the backdrop, and no drawing again', () => {
  const { picture, painter, backdropContext, drawingContext } = startPainter();
  addDrawing(picture, lineFrom(0));
  painter.paint(0);
  drawingContext.calls.length = 0;
  const changes = [
    () => {
      setGrid(picture, 'cartesian');
      painter.paint(0);
    },
    () => {
      setBackground(picture, WHITE);
      painter.paint(0);
    },
    () => {
      painter.repaintBackdrop();
    },
  ];

  const fills = changes.map((change) => {
    backdropContext.calls.length = 0;
    change();
    return countOf(callNames(backdropContext), 'fillRect');
  });

  expect(fills).toEqual([1, 1, 1]);
  expect(callNames(drawingContext)).not.toContain('stroke');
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

test('a stage resized during a run paints the drawing again at the new size', () => {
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
  addDrawing(picture, GROWING_LINE);
  painter.paint(0);

  expect(countOf(callNames(spriteContext), 'stroke')).toBe(1);
  expect(countOf(callNames(drawingContext), 'stroke')).toBe(0);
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

  for (let x = 0; x < 50; x++) addDrawing(picture, lineFrom(x));
  await Promise.resolve();

  expect(heardCount).toBe(1);
});

test.each<[string, (picture: StagePicture) => void]>([
  [
    'a clear',
    (picture) => {
      addDrawing(picture, { kind: 'clear' });
    },
  ],
  [
    'a new background',
    (picture) => {
      setBackground(picture, WHITE);
    },
  ],
  [
    'a new grid',
    (picture) => {
      setGrid(picture, 'polar');
    },
  ],
  [
    'a scroll',
    (picture) => {
      setMiddle(picture, { x: 1, y: 0 });
    },
  ],
  [
    'a sprite',
    (picture) => {
      placeSprite(picture, 's1', spriteOf('a.svg', 40, 'actor'), 0);
    },
  ],
])('%s tells the painter, so the stage is painted again', async (_change, change) => {
  const picture = makePicture();
  const heard = vi.fn();
  listenToPicture(picture, heard);

  change(picture);
  await Promise.resolve();

  expect(heard).toHaveBeenCalledTimes(1);
});

test('a clear empties the drawing canvas and takes the lines still growing with it', () => {
  const { picture, painter, drawingContext, spriteContext } = startPainter();
  addDrawing(picture, lineFrom(0));
  addDrawing(picture, GROWING_LINE);
  painter.paint(0);
  drawingContext.calls.length = 0;
  spriteContext.calls.length = 0;

  addDrawing(picture, { kind: 'clear' });
  painter.paint(1);

  expect(callNames(drawingContext)).toContain('clearRect');
  expect(callNames(spriteContext)).toContain('clearRect');
  expect(callNames(spriteContext)).not.toContain('stroke');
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
