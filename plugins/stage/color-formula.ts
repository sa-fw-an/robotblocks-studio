import { oklchToScreen, screenToOklch } from './oklch';
import type { ScreenRgb } from './oklch';
import type { StageColor } from './services';

/** A screen colour with each channel a whole number from 0 to 255. */
type RgbBytes = { red: number; green: number; blue: number };

// The owner chose a formula over v3's Munsell table: hues keep v3's meaning, but every hue is bright
// at shade 50 and equal steps look equal (OKLCH). We don't copy v3's table on purpose.
type HueAnchor = { hue: number; angle: number; lightness: number };

// Each anchor gives an OKLCH hue angle and the lightness of the full colour at shade 50.
// Yellow and lime sit lighter so they stay clear yellow, not mustard; blue and violet sit darker.
const HUE_ANCHORS: HueAnchor[] = [
  { hue: 0, angle: 25, lightness: 0.63 }, // red
  { hue: 10, angle: 55, lightness: 0.72 }, // orange
  { hue: 20, angle: 95, lightness: 0.88 }, // yellow
  { hue: 30, angle: 125, lightness: 0.84 }, // lime
  { hue: 40, angle: 145, lightness: 0.72 }, // green
  { hue: 50, angle: 180, lightness: 0.72 }, // teal
  { hue: 60, angle: 225, lightness: 0.7 }, // sky blue
  { hue: 70, angle: 260, lightness: 0.6 }, // blue
  { hue: 80, angle: 290, lightness: 0.58 }, // violet
  { hue: 90, angle: 320, lightness: 0.62 }, // purple
  { hue: 100, angle: 385, lightness: 0.63 }, // red again, one full turn on
];

const COLOR_RANGE = 100;
const FULL_COLOR_SHADE = 50;
const FULL_TURN_DEGREES = 360;
// Shade 50 of a grey (grey 0) is a middle grey, like v3's.
const NEUTRAL_LIGHTNESS = 0.6;
// A cap on chroma keeps the brightest hues from glaring next to the others.
const HIGHEST_CHROMA = 0.22;
// Below this chroma a colour is a grey and has no hue to read.
const GREY_CHROMA = 0.002;
const CHROMA_SEARCH_STEPS = 24;
const SCREEN_CHANNEL_MAX = 255;

function clamp(value: number, lowest: number, highest: number): number {
  return Math.min(Math.max(value, lowest), highest);
}

function between(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

function anchorAtHue(hue: number): { angle: number; lightness: number } {
  const nextIndex = HUE_ANCHORS.findIndex((anchor) => anchor.hue > hue);
  const before = HUE_ANCHORS[nextIndex - 1];
  const after = HUE_ANCHORS[nextIndex];
  if (before === undefined || after === undefined) throw new Error(`No hue anchor for ${hue}`);
  const share = (hue - before.hue) / (after.hue - before.hue);
  return {
    angle: between(before.angle, after.angle, share),
    lightness: between(before.lightness, after.lightness, share),
  };
}

function hueAtAngle(angle: number): number {
  const firstAngle = HUE_ANCHORS[0]?.angle ?? 0;
  const turned = angle < firstAngle ? angle + FULL_TURN_DEGREES : angle;
  const nextIndex = HUE_ANCHORS.findIndex((anchor) => anchor.angle > turned);
  const before = HUE_ANCHORS[nextIndex - 1];
  const after = HUE_ANCHORS[nextIndex];
  if (before === undefined || after === undefined) throw new Error(`No hue anchor for ${angle}°`);
  const share = (turned - before.angle) / (after.angle - before.angle);
  return between(before.hue, after.hue, share);
}

// The middle lightness moves from a neutral grey's to the hue's own as grey goes from 0 to 100.
function middleLightness(hueLightness: number, grey: number): number {
  return between(NEUTRAL_LIGHTNESS, hueLightness, grey / COLOR_RANGE);
}

// Two straight pieces meeting at shade 50, so shade 50 is always the full colour, as in v3:
// below it the colour darkens to black at 0, above it it lightens to white at 100.
function shadeToLightness(shade: number, middle: number): number {
  if (shade <= FULL_COLOR_SHADE) return (shade / FULL_COLOR_SHADE) * middle;
  return between(middle, 1, (shade - FULL_COLOR_SHADE) / (COLOR_RANGE - FULL_COLOR_SHADE));
}

function lightnessToShade(lightness: number, middle: number): number {
  if (lightness <= middle) return (lightness / middle) * FULL_COLOR_SHADE;
  const share = (lightness - middle) / (1 - middle);
  return between(FULL_COLOR_SHADE, COLOR_RANGE, share);
}

function isOnScreen({ red, green, blue }: ScreenRgb): boolean {
  return [red, green, blue].every((channel) => channel >= 0 && channel <= 1);
}

// Lighter than the full colour, chroma fades evenly to none at white, so light tints never glare.
// Shade 50 is never lighter than this, so it keeps its full chroma.
function tintChroma(lightness: number, hueLightness: number): number {
  const fullLightness = Math.max(hueLightness, NEUTRAL_LIGHTNESS);
  if (lightness <= fullLightness) return HIGHEST_CHROMA;
  return (HIGHEST_CHROMA * (1 - lightness)) / (1 - fullLightness);
}

// Grey 100 is the most colour the screen can show at this lightness and angle, so no colour is
// ever off the screen: we lower the chroma, never change the hue.
function fullChroma(lightness: number, angle: number, hueLightness: number): number {
  // No formula gives the screen's edge in OKLCH, so we halve the gap between too much and enough.
  let lowest = 0;
  let highest = tintChroma(lightness, hueLightness);
  if (isOnScreen(oklchToScreen({ lightness, chroma: highest, angle }))) return highest;
  for (let step = 0; step < CHROMA_SEARCH_STEPS; step += 1) {
    const chroma = (lowest + highest) / 2;
    if (isOnScreen(oklchToScreen({ lightness, chroma, angle }))) lowest = chroma;
    else highest = chroma;
  }
  return lowest;
}

function greyFromChroma(chroma: number, available: number): number {
  if (available === 0) return 0;
  return clamp((chroma / available) * COLOR_RANGE, 0, COLOR_RANGE);
}

function toChannel(part: number): number {
  return Math.round(clamp(part, 0, 1) * SCREEN_CHANNEL_MAX);
}

// Hue wraps around; shade and grey are clamped (11 §9).
/** The screen colour, each channel 0 to 255, for a colour's hue, shade and grey. */
export function colorToRgb({ hue, shade, grey }: StageColor): RgbBytes {
  const wrappedHue = ((hue % COLOR_RANGE) + COLOR_RANGE) % COLOR_RANGE;
  const greyAmount = clamp(grey, 0, COLOR_RANGE);
  const anchor = anchorAtHue(wrappedHue);
  const middle = middleLightness(anchor.lightness, greyAmount);
  const lightness = shadeToLightness(clamp(shade, 0, COLOR_RANGE), middle);
  const chroma = (greyAmount / COLOR_RANGE) * fullChroma(lightness, anchor.angle, anchor.lightness);
  const { red, green, blue } = oklchToScreen({ lightness, chroma, angle: anchor.angle });
  return { red: toChannel(red), green: toChannel(green), blue: toChannel(blue) };
}

/** The hue, shade and grey of a screen colour with each channel 0 to 255. */
export function rgbToColor(red: number, green: number, blue: number): StageColor {
  const screen = {
    red: red / SCREEN_CHANNEL_MAX,
    green: green / SCREEN_CHANNEL_MAX,
    blue: blue / SCREEN_CHANNEL_MAX,
  };
  const { lightness, chroma, angle } = screenToOklch(screen);
  const isGrey = chroma < GREY_CHROMA;
  const hue = isGrey ? 0 : hueAtAngle(angle);
  const anchor = anchorAtHue(hue);
  const grey = isGrey ? 0 : greyFromChroma(chroma, fullChroma(lightness, angle, anchor.lightness));
  const shade = lightnessToShade(lightness, middleLightness(anchor.lightness, grey));
  return { hue, shade: clamp(shade, 0, COLOR_RANGE), grey };
}
