import { colorFromHue } from './color-reading';
import type { StageColor } from './services';

// v3's colour blocks: six hues, and black and white as shade 0 and 100 (11 §7.1).
const NAMED_HUES = {
  red: 0,
  orange: 10,
  yellow: 20,
  green: 40,
  blue: 70,
  purple: 90,
} as const;

/** Colours with a name, by name, in the order the background setting lists them. */
export const NAMED_COLORS = {
  white: { hue: 0, shade: 100, grey: 0 },
  grey: { hue: 0, shade: 50, grey: 0 },
  black: { hue: 0, shade: 0, grey: 0 },
  red: colorFromHue(NAMED_HUES.red),
  orange: colorFromHue(NAMED_HUES.orange),
  yellow: colorFromHue(NAMED_HUES.yellow),
  green: colorFromHue(NAMED_HUES.green),
  blue: colorFromHue(NAMED_HUES.blue),
  purple: colorFromHue(NAMED_HUES.purple),
} satisfies Record<string, StageColor>;

/** The colour with this name, or undefined when no colour has it. */
export function findNamedColor(name: string): StageColor | undefined {
  return Object.entries(NAMED_COLORS).find(([colorName]) => colorName === name)?.[1];
}

/** The name of a hue that has one, like `blue` for 70. */
export function findHueName(hue: number): string | undefined {
  return Object.entries(NAMED_HUES).find(([, namedHue]) => namedHue === hue)?.[0];
}
