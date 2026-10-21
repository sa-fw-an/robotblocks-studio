import dark from './dark.json' with { type: 'json' };
import highContrast from './high-contrast.json' with { type: 'json' };
import { lightTheme } from './theme';
import type { Theme } from './theme';

/** The themes that ship, by the name the `app.theme` setting holds (09 §8). */
export const THEMES: Record<string, Theme> = {
  light: lightTheme,
  dark,
  'high-contrast': highContrast,
};
