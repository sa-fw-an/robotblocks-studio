/** A colour as red, green and blue, each 0 to 255. */
export type Rgb = { red: number; green: number; blue: number };

/** A colour as hue (0 to 360), saturation and lightness (each 0 to 100). */
type Hsl = { hue: number; saturation: number; lightness: number };

// A colour this light or this dark reads as white or black, and one this little saturated as grey, whatever its hue.
const GREY_SATURATION = 15;
const WHITE_LIGHTNESS = 85;
const BLACK_LIGHTNESS = 15;
const DEGREES_PER_SIXTH = 60;
const SIXTHS_IN_CIRCLE = 6;
const PERCENT = 100;
const FULL_CHANNEL = 255;

// Each colour family starts at this hue and runs up to the next one; red wraps round past 360.
const HUE_FAMILIES = [
  { from: 0, name: 'red' },
  { from: 15, name: 'orange' },
  { from: 45, name: 'yellow' },
  { from: 75, name: 'green' },
  { from: 165, name: 'cyan' },
  { from: 195, name: 'blue' },
  { from: 255, name: 'purple' },
  { from: 285, name: 'magenta' },
  { from: 315, name: 'pink' },
  { from: 345, name: 'red' },
];

// The hue of the brightest channel, counted in sixths of the colour circle.
function hueSixths({ red, green, blue }: Rgb, max: number, range: number): number {
  if (max === red) return (green - blue) / range + (green < blue ? SIXTHS_IN_CIRCLE : 0);
  if (max === green) return (blue - red) / range + 2;
  return (red - green) / range + 4;
}

/** Turns red, green and blue into hue, saturation and lightness. */
function toHsl(color: Rgb): Hsl {
  const red = color.red / FULL_CHANNEL;
  const green = color.green / FULL_CHANNEL;
  const blue = color.blue / FULL_CHANNEL;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  if (max === min) return { hue: 0, saturation: 0, lightness: lightness * PERCENT };
  const range = max - min;
  const saturation = lightness > 0.5 ? range / (2 - max - min) : range / (max + min);
  const hue = hueSixths({ red, green, blue }, max, range) * DEGREES_PER_SIXTH;
  return { hue, saturation: saturation * PERCENT, lightness: lightness * PERCENT };
}

/** The family a colour belongs to, like `red` or `grey`, so two shades of one brick count as the same colour. */
export function colorFamily(color: Rgb): string {
  const { hue, saturation, lightness } = toHsl(color);
  // Checked before saturation: paper in warm light is very light but has a strong tint by the numbers.
  if (lightness > WHITE_LIGHTNESS) return 'white';
  if (lightness < BLACK_LIGHTNESS) return 'black';
  if (saturation < GREY_SATURATION) return 'grey';
  return HUE_FAMILIES.findLast((family) => hue >= family.from)?.name ?? 'red';
}
