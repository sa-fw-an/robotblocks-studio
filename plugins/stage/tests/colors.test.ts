import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { colorFromHex, colorToCss } from '../color-model';
import { colorFromText, colorToText, readColor } from '../color-reading';
import munsell from '../munsell.json' with { type: 'json' };

// The test reads v3's table rather than writing colour values out (04 §9).
function tableColor(hueIndex: number, shadeIndex: number, greyIndex: number): string {
  return munsell[hueIndex]?.[shadeIndex]?.[greyIndex] ?? '';
}

function channels(hex: string): number[] {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
}

function withBlueRaisedByOne(hex: string): string {
  const [red = 0, green = 0, blue = 0] = channels(hex);
  const parts = [red, green, Math.min(blue + 1, 255)];
  return `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

const BLACK = tableColor(0, 0, 0);
const WHITE = tableColor(0, 10, 0);

test('hue 0, shade 50, grey 100 is the colour in v3’s table at that place', () => {
  expect(colorToCss({ hue: 0, shade: 50, grey: 100 })).toBe(tableColor(0, 5, 14));
  expect(colorToCss({ hue: 70, shade: 50, grey: 100 })).toBe(tableColor(28, 5, 14));
});

test('shade 0 is black and shade 100 is white, whatever the hue', () => {
  expect(colorToCss({ hue: 30, shade: 0, grey: 100 })).toBe(BLACK);
  expect(colorToCss({ hue: 30, shade: 100, grey: 100 })).toBe(WHITE);
});

test('"Hue, shade or grey outside 0 to 100": hue wraps around; shade and grey are clamped', () => {
  const blue = { hue: 70, shade: 50, grey: 100 };
  expect(colorToCss({ ...blue, hue: 170 })).toBe(colorToCss(blue));
  expect(colorToCss({ ...blue, hue: -30 })).toBe(colorToCss(blue));
  expect(colorToCss({ ...blue, shade: 150 })).toBe(colorToCss({ ...blue, shade: 100 }));
  expect(colorToCss({ ...blue, grey: -5 })).toBe(colorToCss({ ...blue, grey: 0 }));
});

test('a shade between two table rows is blended from both', () => {
  const [darker = 0] = channels(tableColor(0, 5, 0));
  const [lighter = 0] = channels(tableColor(0, 6, 0));

  const [blended] = channels(colorToCss({ hue: 0, shade: 55, grey: 0 }));

  expect(blended).toBe(Math.round((darker + lighter) / 2));
});

test('a CSS colour that is in the table reads back as the same colour', () => {
  const fullRed = tableColor(0, 5, 14);

  expect(colorToCss(colorFromHex(fullRed))).toBe(fullRed);
  expect(colorFromHex(WHITE.toUpperCase())).toEqual({ hue: 0, shade: 100, grey: 0 });
});

test('a CSS colour that is not in the table reads as the nearest one', () => {
  const tableBlue = tableColor(28, 4, 10);

  expect(colorFromHex(withBlueRaisedByOne(tableBlue))).toEqual(colorFromHex(tableBlue));
});

test('a number is read as a hue with a new turtle’s shade and grey', () => {
  expect(readColor(70)).toEqual({ hue: 70, shade: 50, grey: 100 });
  expect(readColor(makeFraction(1, 2))).toEqual({ hue: 0.5, shade: 50, grey: 100 });
});

test('a colour value is kept as it is', () => {
  expect(readColor({ hue: 10, shade: 20, grey: 30 })).toEqual({ hue: 10, shade: 20, grey: 30 });
});

test('text is read as typed: a hue, three numbers, or a CSS colour', () => {
  expect(readColor('40')).toEqual({ hue: 40, shade: 50, grey: 100 });
  expect(readColor('40, 60, 80')).toEqual({ hue: 40, shade: 60, grey: 80 });
  expect(readColor(BLACK)).toEqual({ hue: 0, shade: 0, grey: 0 });
});

test('a value that is not a colour reads as undefined', () => {
  expect(readColor('purple-ish')).toBeUndefined();
  expect(readColor(true)).toBeUndefined();
  expect(readColor({ name: 'red' })).toBeUndefined();
});

test('typed slot text gives a hue number or a colour value', () => {
  expect(colorFromText(' 70 ')).toBe(70);
  expect(colorFromText('70, 50, 100')).toEqual({ hue: 70, shade: 50, grey: 100 });
});

test('typed slot text that is not a colour is not accepted', () => {
  expect(colorFromText('')).toBeUndefined();
  expect(colorFromText('70, 50')).toBeUndefined();
  expect(colorFromText('70, fifty, 100')).toBeUndefined();
});

test('a colour turns into text that reads back as the same colour', () => {
  const color = { hue: 72.5, shade: 40, grey: 90 };

  expect(colorToText(color)).toBe('72.5, 40, 90');
  expect(colorFromText(colorToText(color))).toEqual(color);
  expect(colorToText(70)).toBe('70');
});
