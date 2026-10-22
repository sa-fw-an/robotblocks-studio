import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { colorToRgb, rgbToColor } from '../color-formula';
import { colorFromHex, colorToCss } from '../color-model';
import { colorFromText, colorToText, readColor } from '../color-reading';
import { screenToOklch } from '../oklch';
import type { StageColor } from '../services';

const SCREEN_CHANNEL_MAX = 255;
const HUE_RANGE = 100;
const ROUND_TRIP_TOLERANCE = 1.5;
const PALE_TINT_CHROMA = 0.05;

// We check what the eye sees: the OKLCH hue angle (in degrees) and lightness of the screen colour.
function seen(color: StageColor) {
  const { red, green, blue } = colorToRgb(color);
  return screenToOklch({
    red: red / SCREEN_CHANNEL_MAX,
    green: green / SCREEN_CHANNEL_MAX,
    blue: blue / SCREEN_CHANNEL_MAX,
  });
}

// Tests build CSS colours from channels, since colour values live only in colors.ts (04 §9).
function cssFrom(red: number, green: number, blue: number): string {
  return `#${[red, green, blue].map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

const BLACK = cssFrom(0, 0, 0);
const WHITE = cssFrom(255, 255, 255);
const MIDDLE_GREY = cssFrom(128, 128, 128);
const SCREEN_RED = cssFrom(255, 0, 0);

function angleOfHue(hue: number): number {
  return seen({ hue, shade: 50, grey: 100 }).angle;
}

// Hues go round a wheel, so 99.9 is next to 0.
function hueGap(first: number, second: number): number {
  const gap = Math.abs(first - second);
  return Math.min(gap, HUE_RANGE - gap);
}

function isNeutral(hex: string): boolean {
  return hex.slice(1, 3) === hex.slice(3, 5) && hex.slice(3, 5) === hex.slice(5, 7);
}

test('hue 0 is red, 10 orange and 20 yellow, like v3', () => {
  expect(angleOfHue(0)).toBeGreaterThan(10);
  expect(angleOfHue(0)).toBeLessThan(40);
  expect(angleOfHue(10)).toBeGreaterThan(40);
  expect(angleOfHue(10)).toBeLessThan(75);
  expect(angleOfHue(20)).toBeGreaterThan(80);
  expect(angleOfHue(20)).toBeLessThan(115);
});

test('hue 40 is green, 70 blue and 90 purple, like v3', () => {
  expect(angleOfHue(40)).toBeGreaterThan(125);
  expect(angleOfHue(40)).toBeLessThan(160);
  expect(angleOfHue(70)).toBeGreaterThan(240);
  expect(angleOfHue(70)).toBeLessThan(275);
  expect(angleOfHue(90)).toBeGreaterThan(295);
  expect(angleOfHue(90)).toBeLessThan(340);
});

test('shade 0 is black and shade 100 is white, whatever the hue', () => {
  expect(colorToCss({ hue: 30, shade: 0, grey: 100 })).toBe(BLACK);
  expect(colorToCss({ hue: 30, shade: 100, grey: 100 })).toBe(WHITE);
});

test('grey 0 is a neutral grey, whatever the hue', () => {
  expect(isNeutral(colorToCss({ hue: 0, shade: 50, grey: 0 }))).toBe(true);
  expect(isNeutral(colorToCss({ hue: 70, shade: 30, grey: 0 }))).toBe(true);
});

test('each step up in shade looks lighter than the one before', () => {
  const shades = [10, 20, 30, 40, 50, 60, 70, 80, 90];
  const lightness = shades.map((shade) => seen({ hue: 20, shade, grey: 100 }).lightness);

  for (let index = 1; index < lightness.length; index += 1) {
    expect(lightness[index]).toBeGreaterThan(lightness[index - 1] ?? 1);
  }
});

test('light shades are an even pale tint across every hue', () => {
  const hues = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95];
  const chromaAt = (shade: number) => hues.map((hue) => seen({ hue, shade, grey: 100 }).chroma);

  expect(Math.max(...chromaAt(90))).toBeLessThan(PALE_TINT_CHROMA);
  expect(Math.max(...chromaAt(80))).toBeLessThan(2 * PALE_TINT_CHROMA);
});

test('"Hue, shade or grey outside 0 to 100": hue wraps around; shade and grey are clamped', () => {
  const blue = { hue: 70, shade: 50, grey: 100 };
  expect(colorToCss({ ...blue, hue: 170 })).toBe(colorToCss(blue));
  expect(colorToCss({ ...blue, hue: -30 })).toBe(colorToCss(blue));
  expect(colorToCss({ ...blue, shade: 150 })).toBe(colorToCss({ ...blue, shade: 100 }));
  expect(colorToCss({ ...blue, grey: -5 })).toBe(colorToCss({ ...blue, grey: 0 }));
});

test('a colour turned into a screen colour reads back as nearly the same colour', () => {
  const colors = [
    { hue: 0, shade: 50, grey: 100 },
    { hue: 23, shade: 40, grey: 80 },
    { hue: 47.5, shade: 65, grey: 50 },
    { hue: 72, shade: 30, grey: 90 },
    { hue: 91, shade: 55, grey: 30 },
    { hue: 25, shade: 80, grey: 70 },
  ];

  colors.forEach((color) => {
    const { red, green, blue } = colorToRgb(color);
    const readBack = rgbToColor(red, green, blue);
    expect(hueGap(readBack.hue, color.hue)).toBeLessThan(ROUND_TRIP_TOLERANCE);
    expect(Math.abs(readBack.shade - color.shade)).toBeLessThan(ROUND_TRIP_TOLERANCE);
    expect(Math.abs(readBack.grey - color.grey)).toBeLessThan(ROUND_TRIP_TOLERANCE);
  });
});

test('the screen’s own red, typed in capitals, reads as a full red', () => {
  const red = colorFromHex(SCREEN_RED.toUpperCase());

  expect(hueGap(red.hue, 0)).toBeLessThan(5);
  expect(red.grey).toBe(100);
});

test('white, black and a middle grey read as shade 100, 0 and 50 with no colour', () => {
  expect(colorFromHex(WHITE)).toEqual({ hue: 0, shade: 100, grey: 0 });
  expect(colorFromHex(BLACK)).toEqual({ hue: 0, shade: 0, grey: 0 });
  expect(colorFromHex(MIDDLE_GREY)).toEqual({ hue: 0, shade: 50, grey: 0 });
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
