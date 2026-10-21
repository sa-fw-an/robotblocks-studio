import { uiColorVariable } from '../themes/theme';
import type { UiColorName } from '../themes/theme';

/** A theme colour as a CSS value, for SVG fills that a class can't reach. */
export function themeColor(name: UiColorName): string {
  return `var(${uiColorVariable(name)})`;
}
