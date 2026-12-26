import { contrastRatio, mixColors } from './contrast';
import {
  BLOCK_TEXT_VARIABLE,
  blockColorVariables,
  personColorVariable,
  PLACEHOLDER_TEXT_VARIABLE,
  STAGE_BRIGHTNESS_VARIABLE,
  uiColorVariable,
} from './theme';
import type { BlockColors, BlockStyle, Theme, UiColorName } from './theme';

const WHITE = '#FFFFFF';
const BLACK = '#000000';
const SHADE_STEPS = 20;
const STROKE_SHADE = 0.2;
const UI_COLOR_NAMES: readonly UiColorName[] = [
  'bg',
  'panel',
  'border',
  'text',
  'muted',
  'disabled',
  'accent',
  'selected',
  'focus',
  'error',
  'warning',
  'success',
  'textOnColor',
  'shadow',
];

// Mixes white into the colour under dark words, or black under light words, until the words read well.
function readableFill(defaultColor: string, theme: Theme): string {
  const isTextDark = contrastRatio(theme.blockText, WHITE) > contrastRatio(theme.blockText, BLACK);
  const toward = isTextDark ? WHITE : BLACK;
  for (let step = 0; step < SHADE_STEPS; step++) {
    const fill = mixColors(defaultColor, toward, step / SHADE_STEPS);
    if (contrastRatio(fill, theme.blockText) >= theme.minimumContrast) return fill;
  }
  return toward;
}

// A placeholder's grey is dark in a dark theme, so its words take whichever text colour reads better there.
function placeholderText({ ui, blockText }: Theme): string {
  const isBlockTextBetter =
    contrastRatio(blockText, ui.border) >= contrastRatio(ui.text, ui.border);
  return isBlockTextBetter ? blockText : ui.text;
}

/** The fallback rule: a colour name the theme doesn't list gets colours made from the plugin's default. */
export function fallbackColors(defaultColor: string, theme: Theme): BlockColors {
  const fill = readableFill(defaultColor, theme);
  const stroke = mixColors(fill, BLACK, STROKE_SHADE);
  return { fill, stroke, highlight: stroke };
}

// The theme's table for a block style. A theme with no Soft table shows its Classic one.
function blockTable(theme: Theme, blockStyle: BlockStyle): Record<string, BlockColors> {
  if (blockStyle === 'soft') return theme.softBlocks ?? theme.blocks;
  return theme.blocks;
}

function blockColorsFor(
  name: string,
  theme: Theme,
  table: Record<string, BlockColors>,
  colorDefaults: ReadonlyMap<string, string>,
): BlockColors {
  const listed = table[name];
  if (listed !== undefined) return listed;
  const defaultColor = colorDefaults.get(name);
  if (defaultColor === undefined) throw new Error(`The colour name ${name} has no default`);
  return fallbackColors(defaultColor, theme);
}

/** Every CSS variable a theme sets, by variable name, for the window, the stage's brightness and each colour name
    the plugins added, with block colours in the chosen block style. */
export function themeVariables(
  theme: Theme,
  colorDefaults: ReadonlyMap<string, string>,
  blockStyle: BlockStyle,
): Map<string, string> {
  const variables = new Map<string, string>();
  for (const name of UI_COLOR_NAMES) variables.set(uiColorVariable(name), theme.ui[name]);
  for (const [index, color] of theme.people.entries()) {
    variables.set(personColorVariable(index), color);
  }
  variables.set(BLOCK_TEXT_VARIABLE, theme.blockText);
  variables.set(PLACEHOLDER_TEXT_VARIABLE, placeholderText(theme));
  variables.set(STAGE_BRIGHTNESS_VARIABLE, String(theme.stageBrightness));
  const table = blockTable(theme, blockStyle);
  for (const name of new Set([...Object.keys(table), ...colorDefaults.keys()])) {
    const names = blockColorVariables(name);
    const colors = blockColorsFor(name, theme, table, colorDefaults);
    variables.set(names.fill, colors.fill);
    variables.set(names.stroke, colors.stroke);
    variables.set(names.highlight, colors.highlight);
  }
  return variables;
}
