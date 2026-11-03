import { colorToRgb, rgbToColor } from './color-formula';
import type { StageColor } from './services';

const HUE_RANGE = 100;

/** The CSS colour, like `#ff0068`, for a colour in hue, shade and grey numbers. */
export function colorToCss(color: StageColor): string {
  const { red, green, blue } = colorToRgb(color);
  const parts = [red, green, blue].map((part) => part.toString(16).padStart(2, '0'));
  return `#${parts.join('')}`;
}

// Whole numbers, so the slot shows `2, 50, 100` rather than long decimals; 99.7 wraps round to 0.
/** The colour nearest to a screen colour with each channel 0 to 255, as hue, shade and grey numbers. */
export function colorFromRgb(red: number, green: number, blue: number): StageColor {
  const { hue, shade, grey } = rgbToColor(red, green, blue);
  return { hue: Math.round(hue) % HUE_RANGE, shade: Math.round(shade), grey: Math.round(grey) };
}

/** The colour nearest to a CSS colour like `#ff0000`, as hue, shade and grey numbers. */
export function colorFromHex(hex: string): StageColor {
  return colorFromRgb(
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  );
}
