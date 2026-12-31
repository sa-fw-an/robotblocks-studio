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

function textOf(text: string) {
  const at = { x: 0, y: 0 };
  return { kind: 'text', at, text, heading: 90, font: 'serif', size: 24, pen: PEN } as const;
}

test('words from the project are written as text, never as markup', () => {
  const svg = writeSvg(pictureWith([textOf('<script>"a" & b</script>')]), toCss);

  expect(bodyOf(svg)).toEqual([
    '<text transform="translate(600 450) rotate(90)" font-family="serif" font-size="24" fill="hue0">&lt;script&gt;&quot;a&quot; &amp; b&lt;/script&gt;</text>',
  ]);
});

test.each([
  ['a  b', 'a  b'],
  [' a', ' a'],
  ['a ', 'a '],
  // The stage draws a tab or a line break as a space.
  ['a\r\nb', 'a  b'],
  ['\ta', ' a'],
])('spaces a viewer would drop from %j are kept, as on the stage', (typed, written) => {
  const [line] = bodyOf(writeSvg(pictureWith([textOf(typed)]), toCss));

  expect(line).toContain(` xml:space="preserve">${written}</text>`);
});

test('single spaces between words need no mark to be kept', () => {
  const [spaced, broken] = bodyOf(
    writeSvg(pictureWith([textOf('one two three'), textOf('one\ntwo')]), toCss),
  );

  expect(spaced).toContain('fill="hue0">one two three</text>');
  expect(broken).toContain('fill="hue0">one two</text>');
});

test('signs an XML file may not hold are left out of words and fonts, and emoji stay', () => {
  const pasted = { ...textOf('a\u000Bb\u0000\uFFFF 😀 שלום'), font: 'se\u0001rif' };

  const [line] = bodyOf(writeSvg(pictureWith([pasted]), toCss));

  expect(line).toContain('font-family="serif"');
  expect(line).toContain('>ab 😀 שלום</text>');
});
