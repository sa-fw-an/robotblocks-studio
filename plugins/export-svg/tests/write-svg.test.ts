import { expect, test } from 'vitest';
import type { StageEndPicture } from '../../stage/services';
import { writeSvg } from '../write-svg';

const COLOR = { hue: 0, shade: 50, grey: 100 };
const PEN = { color: COLOR, translucency: 0, size: 4 };

function pictureWith(drawings: StageEndPicture['drawings'], middle = { x: 0, y: 0 }) {
  const picture: StageEndPicture = {
    background: COLOR,
    grid: 'none',
    middle,
    drawings,
    sprites: [],
  };
  return picture;
}

// Names each colour by its hue, so the test needs no real colour formula.
const toCss = (color: { hue: number }) => `hue${String(color.hue)}`;

function bodyOf(svg: string): string[] {
  return svg.trimEnd().split('\n').slice(2, -1);
}

test('the stage origin is the middle of the SVG and y goes up', () => {
  const line = {
    kind: 'line',
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 50 },
    ],
    pen: PEN,
  } as const;

  const svg = writeSvg(pictureWith([line]), toCss);

  expect(bodyOf(svg)).toEqual([
    '<polyline points="600,450 700,400" fill="none" stroke="hue0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
  ]);
});

test('a scrolled view moves the drawing the other way', () => {
  const line = {
    kind: 'line',
    points: [
      { x: 100, y: 0 },
      { x: 100, y: 0 },
    ],
    pen: PEN,
  } as const;

  const svg = writeSvg(pictureWith([line], { x: 100, y: 0 }), toCss);

  expect(bodyOf(svg)[0]).toContain('points="600,450 600,450"');
});

test('a see-through fill gets an opacity, and numbers keep two decimals', () => {
  const fill = {
    kind: 'fill',
    parts: [
      [
        { x: 0.123, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
    ],
    color: COLOR,
    translucency: 25,
  } as const;

  const svg = writeSvg(pictureWith([fill]), toCss);

  expect(bodyOf(svg)).toEqual([
    '<path d="M 600.12,450 610,450 610,440 Z" fill="hue0" opacity="0.75"/>',
  ]);
});

test('words from the project are written as text, never as markup', () => {
  const text = {
    kind: 'text',
    at: { x: 0, y: 0 },
    text: '<script>"a" & b</script>',
    heading: 90,
    font: 'serif',
    size: 24,
    pen: PEN,
  } as const;

  const svg = writeSvg(pictureWith([text]), toCss);

  expect(bodyOf(svg)).toEqual([
    '<text transform="translate(600 450) rotate(90)" font-family="serif" font-size="24" fill="hue0">&lt;script&gt;&quot;a&quot; &amp; b&lt;/script&gt;</text>',
  ]);
});
