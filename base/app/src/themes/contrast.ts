const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const CHANNEL_MAX = 255;

type Channels = [red: number, green: number, blue: number];

// Plugins give colours as plain text, so each one is checked before use (04 §9).
function readHexColor(color: string): Channels {
  if (!HEX_COLOR.test(color)) throw new Error(`"${color}" is not a colour like #D98A43`);
  const value = Number.parseInt(color.slice(1), 16);
  return [(value >> 16) & CHANNEL_MAX, (value >> 8) & CHANNEL_MAX, value & CHANNEL_MAX];
}

function toHexColor(channels: Channels): string {
  const parts = channels.map((channel) => channel.toString(16).padStart(2, '0'));
  return `#${parts.join('').toUpperCase()}`;
}

// The numbers in these two functions are the WCAG 2 formula for how bright a colour looks.
function channelLightness(channel: number): number {
  const share = channel / CHANNEL_MAX;
  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
}

function lightness(color: string): number {
  const [red, green, blue] = readHexColor(color);
  return (
    0.2126 * channelLightness(red) +
    0.7152 * channelLightness(green) +
    0.0722 * channelLightness(blue)
  );
}

/** How well two colours stand apart, from 1 (the same) to 21 (black on white), as WCAG 2 counts it. */
export function contrastRatio(first: string, second: string): number {
  const brighter = Math.max(lightness(first), lightness(second));
  const darker = Math.min(lightness(first), lightness(second));
  return (brighter + 0.05) / (darker + 0.05);
}

function mixChannel(start: number, end: number, amount: number): number {
  return Math.round(start * (1 - amount) + end * amount);
}

/** Mixes `amount` (0 to 1) of the colour `toward` into `color`. */
export function mixColors(color: string, toward: string, amount: number): string {
  const [startRed, startGreen, startBlue] = readHexColor(color);
  const [endRed, endGreen, endBlue] = readHexColor(toward);
  return toHexColor([
    mixChannel(startRed, endRed, amount),
    mixChannel(startGreen, endGreen, amount),
    mixChannel(startBlue, endBlue, amount),
  ]);
}
