import munsell from './munsell.json' with { type: 'json' };
import type { StageColor } from './services';

// v3's Munsell table: 40 hues, each with 11 shades (black to white), each with 15 greys (11 §11).
const HUE_COUNT = 40;
const SHADE_STEPS = 10;
const GREY_STEPS = 14;
const COLOR_RANGE = 100;

type Rgb = { red: number; green: number; blue: number };

function tableColor(hueIndex: number, shadeIndex: number, greyIndex: number): string {
  const hex = munsell[hueIndex]?.[shadeIndex]?.[greyIndex];
  if (hex === undefined) throw new Error(`The colour table has no entry ${hueIndex}/${shadeIndex}`);
  return hex;
}

function clamp(value: number, lowest: number, highest: number): number {
  return Math.min(Math.max(value, lowest), highest);
}

function readHex(hex: string): Rgb {
  return {
    red: parseInt(hex.slice(1, 3), 16),
    green: parseInt(hex.slice(3, 5), 16),
    blue: parseInt(hex.slice(5, 7), 16),
  };
}

function writeHex({ red, green, blue }: Rgb): string {
  const parts = [red, green, blue].map((part) => part.toString(16).padStart(2, '0'));
  return `#${parts.join('')}`;
}

function mix(dark: Rgb, light: Rgb, lightShare: number): Rgb {
  const mixPart = (from: number, to: number) => Math.round(from + (to - from) * lightShare);
  return {
    red: mixPart(dark.red, light.red),
    green: mixPart(dark.green, light.green),
    blue: mixPart(dark.blue, light.blue),
  };
}

// Like v3's getMunsellColor: hue wraps around, shade and grey are clamped (11 §9), shade is blended.
/** The CSS colour, like `#ff0068`, for a colour in v3's hue, shade and grey numbers. */
export function colorToCss({ hue, shade, grey }: StageColor): string {
  const hueSteps = Math.round(hue / (COLOR_RANGE / HUE_COUNT));
  const hueIndex = ((hueSteps % HUE_COUNT) + HUE_COUNT) % HUE_COUNT;
  const greyIndex = Math.round((clamp(grey, 0, COLOR_RANGE) * GREY_STEPS) / COLOR_RANGE);
  const shadeSteps = (clamp(shade, 0, COLOR_RANGE) * SHADE_STEPS) / COLOR_RANGE;
  const darker = Math.floor(shadeSteps);
  const lighter = Math.min(darker + 1, SHADE_STEPS);
  const dark = readHex(tableColor(hueIndex, darker, greyIndex));
  const light = readHex(tableColor(hueIndex, lighter, greyIndex));
  return writeHex(mix(dark, light, shadeSteps - darker));
}

function distance(first: Rgb, second: Rgb): number {
  const red = first.red - second.red;
  const green = first.green - second.green;
  const blue = first.blue - second.blue;
  return red * red + green * green + blue * blue;
}

/** The table colour nearest to a CSS colour like `#ff0000`, as hue, shade and grey numbers. */
export function colorFromHex(hex: string): StageColor {
  const wanted = readHex(hex);
  let nearest = { hue: 0, shade: 0, grey: 0 };
  let nearestDistance = Infinity;
  munsell.forEach((shades, hueIndex) => {
    shades.forEach((greys, shadeIndex) => {
      greys.forEach((tableHex, greyIndex) => {
        const gap = distance(wanted, readHex(tableHex));
        if (gap >= nearestDistance) return;
        nearestDistance = gap;
        nearest = { hue: hueIndex, shade: shadeIndex, grey: greyIndex };
      });
    });
  });
  return {
    hue: (nearest.hue * COLOR_RANGE) / HUE_COUNT,
    shade: (nearest.shade * COLOR_RANGE) / SHADE_STEPS,
    grey: Math.round((nearest.grey * COLOR_RANGE) / GREY_STEPS),
  };
}
