import { describe, expect, test } from 'vitest';
import { contrastRatio } from '../../src/themes/contrast';
import { themeVariables } from '../../src/themes/theme-variables';
import { THEMES } from '../../src/themes/theme-list';
import { lightTheme } from '../../src/themes/theme';
import type { Theme, UiColorName } from '../../src/themes/theme';

// Lines, icons and the focus ring need 3:1 against what is behind them (WCAG 1.4.11).
const NON_TEXT_CONTRAST = 3;
// Panel and cell borders are quiet, but a grid of empty cells must still show.
const BORDER_CONTRAST = 1.35;
// A button that can't be pressed must look different from one that can.
const DISABLED_CONTRAST = 1.5;
const WORD_COLORS: UiColorName[] = ['text', 'muted', 'disabled', 'accent', 'warning'];
const NON_TEXT_COLORS: UiColorName[] = ['focus', 'error', 'success'];
const BACKGROUNDS: UiColorName[] = ['bg', 'panel'];
// The stage's backdrop is a colour name the stage paints behind its drawing, never a block, so no words sit on it.
const NOT_BLOCKS = ['stage.backdrop'];

type Pair = { name: string; front: string; behind: string };
type ColorTable = Record<string, { fill: string; stroke: string }>;

function blockColors(table: ColorTable | undefined) {
  return Object.entries(table ?? {}).filter(([colorName]) => !NOT_BLOCKS.includes(colorName));
}

// The pairs of colours too close to tell apart, by name, so one test names them all.
function findTooClose(pairs: Pair[], leastContrast: number): string[] {
  return pairs
    .filter(({ front, behind }) => !(contrastRatio(front, behind) >= leastContrast))
    .map(({ name }) => name);
}

function onEachBackground({ ui }: Theme, names: UiColorName[]): Pair[] {
  return BACKGROUNDS.flatMap((background) =>
    names.map((name) => ({
      name: `${name} on ${background}`,
      front: ui[name],
      behind: ui[background],
    })),
  );
}

function blockWords({ blockText }: Theme, table: ColorTable | undefined): Pair[] {
  return blockColors(table).map(([name, { fill }]) => ({ name, front: blockText, behind: fill }));
}

test('black on white has the largest contrast, 21:1', () => {
  expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21);
});

describe.each(Object.entries(THEMES))('colours in the %s theme', (_name, theme) => {
  const { ui, minimumContrast } = theme;

  test('words read well on each background', () => {
    expect(findTooClose(onEachBackground(theme, WORD_COLORS), minimumContrast)).toEqual([]);
  });

  test('words on a switched-off button differ from words on one that works', () => {
    expect(contrastRatio(ui.text, ui.disabled)).toBeGreaterThan(DISABLED_CONTRAST);
  });

  test('icons and borders show on each background', () => {
    const icons = onEachBackground(theme, NON_TEXT_COLORS);

    expect(findTooClose(icons, NON_TEXT_CONTRAST)).toEqual([]);
    expect(findTooClose(onEachBackground(theme, ['border']), BORDER_CONTRAST)).toEqual([]);
  });

  test('words read well on a selected item, a filled button and a placeholder', () => {
    const words = themeVariables(theme, new Map(), 'classic').get('--block-placeholder-text');
    const pairs = [
      { name: 'selected', front: ui.text, behind: ui.selected },
      { name: 'success', front: ui.textOnColor, behind: ui.success },
      { name: 'error', front: ui.textOnColor, behind: ui.error },
      { name: 'accent', front: ui.textOnColor, behind: ui.accent },
      { name: 'placeholder', front: words ?? '', behind: ui.border },
    ];

    expect(findTooClose(pairs, minimumContrast)).toEqual([]);
  });

  test('block words read well on every block, in the Classic and the Soft style', () => {
    expect(findTooClose(blockWords(theme, theme.blocks), minimumContrast)).toEqual([]);
    expect(findTooClose(blockWords(theme, theme.softBlocks), minimumContrast)).toEqual([]);
  });

  test('the Soft style colours every colour name the Classic style does', () => {
    if (theme.softBlocks === undefined) return;
    expect(Object.keys(theme.softBlocks)).toEqual(Object.keys(theme.blocks));
  });
});

test.each(Object.entries(THEMES))(
  'the 8 colours for people carry words, and stand out from the workspace: %s',
  (_name, theme) => {
    expect(new Set(theme.people).size).toBe(8);
    for (const color of theme.people) {
      expect(contrastRatio(theme.ui.textOnColor, color)).toBeGreaterThanOrEqual(
        theme.minimumContrast,
      );
      expect(contrastRatio(color, theme.ui.bg)).toBeGreaterThanOrEqual(NON_TEXT_CONTRAST);
    }
  },
);

test('in High contrast a selected item stands out from the panel', () => {
  const { ui } = THEMES['high-contrast'] ?? lightTheme;
  expect(contrastRatio(ui.selected, ui.panel)).toBeGreaterThan(2.9);
});

test('in High contrast Flow, Action and Boxes have a colour each, so nested blocks stay apart', () => {
  const { blocks } = THEMES['high-contrast'] ?? lightTheme;
  const fills = ['logic.flow', 'logic.action', 'logic.boxes'].map((name) => blocks[name]?.fill);
  expect(new Set(fills).size).toBe(3);
});

test('in High contrast the outline of every block shows on its own colour and on the window', () => {
  const { blocks, ui } = THEMES['high-contrast'] ?? lightTheme;
  const pairs = blockColors(blocks).flatMap(([name, { fill, stroke }]) => [
    { name: `${name} on its colour`, front: stroke, behind: fill },
    { name: `${name} on the window`, front: stroke, behind: ui.bg },
  ]);

  expect(findTooClose(pairs, NON_TEXT_CONTRAST)).toEqual([]);
});

test('High contrast asks for 7:1 and the others for 4.5:1', () => {
  expect(THEMES['high-contrast']?.minimumContrast).toBe(7);
  expect(THEMES.light?.minimumContrast).toBe(4.5);
  expect(THEMES.dark?.minimumContrast).toBe(4.5);
});
