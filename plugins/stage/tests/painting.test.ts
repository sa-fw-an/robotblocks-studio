// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { colorToCss } from '../color-model';
import { AXIS_COLOR } from '../colors';
import { paintBackdrop } from '../paint-backdrop';
import { paintDrawing, setStageUnits } from '../paint-drawing';
import { paintSpritesOnTop } from '../paint-sprites';
import type { StageDrawing, StageSprite } from '../services';
import { callNames, makeFakeContext } from './fake-context';

const MIDDLE = { x: 0, y: 0 };
const WHITE = { hue: 0, shade: 100, grey: 0 };
const PEN = { color: { hue: 0, shade: 50, grey: 100 }, translucency: 25, size: 4 };
const SQUARE = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
];

function frameOf(width: number, height: number, middle = MIDDLE) {
  return { context: makeFakeContext(), width, height, middle };
}

test('stage units have the origin in the middle and y going up', () => {
  const frame = frameOf(1200, 900);

  setStageUnits(frame);

  expect(frame.context.calls).toEqual(['setTransform(1, 0, 0, -1, 600, 450)']);
});

test('on a high-DPI screen one stage unit covers more device pixels, so lines stay sharp', () => {
  const frame = frameOf(2400, 1800);

  setStageUnits(frame);

  expect(frame.context.calls).toEqual(['setTransform(2, 0, 0, -2, 1200, 900)']);
});

test('a scrolled view moves the drawing the other way', () => {
  const frame = frameOf(1200, 900, { x: 100, y: 50 });

  setStageUnits(frame);

  expect(frame.context.calls).toEqual(['setTransform(1, 0, 0, -1, 500, 500)']);
});

test('a line is stroked through its points in its pen colour, size and translucency', () => {
  const context = makeFakeContext();

  paintDrawing(context, { kind: 'line', points: SQUARE, pen: PEN });

  expect(context.calls).toEqual([
    'beginPath()',
    'moveTo(0, 0)',
    'lineTo(10, 0)',
    'lineTo(10, 10)',
    'stroke()',
  ]);
  expect([context.strokeStyle, context.lineWidth, context.globalAlpha]).toEqual([
    colorToCss(PEN.color),
    4,
    0.75,
  ]);
});

test('"fill around an open shape": the shape is closed from the last point to the first', () => {
  const context = makeFakeContext();
  const drawing: StageDrawing = {
    kind: 'fill',
    parts: [SQUARE],
    color: PEN.color,
    translucency: 0,
  };

  paintDrawing(context, drawing);

  expect(callNames(context)).toEqual([
    'beginPath',
    'moveTo',
    'lineTo',
    'lineTo',
    'closePath',
    'fill',
  ]);
  expect(context.fillStyle).toBe(colorToCss(PEN.color));
});

test('a fill of two parts is one path, each part closed, filled once', () => {
  const context = makeFakeContext();
  const drawing: StageDrawing = {
    kind: 'fill',
    parts: [SQUARE, SQUARE],
    color: PEN.color,
    translucency: 0,
  };

  paintDrawing(context, drawing);

  const names = callNames(context);
  expect(names.filter((name) => name === 'beginPath')).toHaveLength(1);
  expect(names.filter((name) => name === 'closePath')).toHaveLength(2);
  expect(names.filter((name) => name === 'fill')).toHaveLength(1);
});

test('text is written at its point, turned to its heading, the right way up', () => {
  const context = makeFakeContext();
  const at = { x: 5, y: 6 };

  paintDrawing(context, {
    kind: 'text',
    at,
    text: 'hi',
    heading: 90,
    font: 'serif',
    size: 20,
    pen: PEN,
  });

  expect(context.calls).toEqual([
    'save()',
    'translate(5, 6)',
    'scale(1, -1)',
    `rotate(${Math.PI / 2})`,
    'fillText(hi, 0, 0)',
    'restore()',
  ]);
  expect(context.font).toBe('20px serif');
});

test('the backdrop fills the canvas with the background colour', () => {
  const frame = frameOf(1200, 900);

  paintBackdrop(frame, WHITE, 'none');

  expect(frame.context.calls).toContain('fillRect(0, 0, 1200, 900)');
  expect(frame.context.fillStyle).toBe(colorToCss(WHITE));
});

test('the Cartesian grid draws a line every 50 stage units, plus the two axes', () => {
  const frame = frameOf(1200, 900);

  paintBackdrop(frame, WHITE, 'cartesian');

  const lines = callNames(frame.context).filter((name) => name === 'lineTo');
  expect(lines).toHaveLength(25 + 19 + 2);
});

test('the grid takes its colours from colors.ts, with the axes drawn last', () => {
  const frame = frameOf(1200, 900);

  paintBackdrop(frame, WHITE, 'cartesian');

  expect(frame.context.strokeStyle).toBe(colorToCss(AXIS_COLOR));
});

test('Cartesian and polar draws both grids: the circles, then the square grid and its axes', () => {
  const frame = frameOf(1200, 900);

  paintBackdrop(frame, WHITE, 'cartesian-polar');

  const names = callNames(frame.context);
  expect(names.filter((name) => name === 'arc').length).toBeGreaterThan(0);
  expect(names.filter((name) => name === 'lineTo').length).toBeGreaterThan(25 + 19 + 2);
  expect(frame.context.strokeStyle).toBe(colorToCss(AXIS_COLOR));
});

test('the polar grid draws circles every 50 stage units out to the corners, and spokes', () => {
  const frame = frameOf(1200, 900);

  paintBackdrop(frame, WHITE, 'polar');

  const names = callNames(frame.context);
  expect(names.filter((name) => name === 'arc')).toHaveLength(15);
  expect(names.filter((name) => name === 'lineTo')).toHaveLength(12);
});

test('a sprite is drawn at its point, turned to its heading, keeping its picture’s shape', () => {
  const frame = frameOf(1200, 900);
  const sprite: StageSprite = {
    image: 'turtle.svg',
    at: { x: 20, y: 30 },
    heading: 180,
    size: 40,
    layer: 'actor',
  };
  const image = new Image();

  paintSpritesOnTop(frame, [{ sprite, shownAt: 0 }], () => ({ image, width: 100, height: 50 }), {
    runTime: 0,
    isMotionReduced: false,
  });

  expect(frame.context.calls).toContain('drawImage(-20, -10, 40, 20)');
  expect(frame.context.calls).toContain(`rotate(${Math.PI})`);
});

test('a sprite whose picture has not loaded yet is skipped', () => {
  const frame = frameOf(1200, 900);
  const sprite: StageSprite = {
    image: 'turtle.svg',
    at: MIDDLE,
    heading: 0,
    size: 40,
    layer: 'actor',
  };

  paintSpritesOnTop(frame, [{ sprite, shownAt: 0 }], () => undefined, {
    runTime: 0,
    isMotionReduced: false,
  });

  expect(callNames(frame.context)).not.toContain('drawImage');
});
