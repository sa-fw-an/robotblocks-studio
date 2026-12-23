import { describe, expect, test } from 'vitest';
import { contrastRatio } from '../../src/themes/contrast';
import { themeVariables } from '../../src/themes/theme-variables';
import { THEMES } from '../../src/themes/theme-list';
import { lightTheme } from '../../src/themes/theme';
import type { UiColorName } from '../../src/themes/theme';

// Lines, icons and the focus ring need 3:1 against what is behind them (WCAG 1.4.11).
const NON_TEXT_CONTRAST = 3;
// Panel and cell borders are quiet, but a grid of empty cells must still show.
const BORDER_CONTRAST = 1.35;
const WORD_COLORS: UiColorName[] = ['text', 'muted', 'accent', 'warning'];
const NON_TEXT_COLORS: UiColorName[] = ['focus', 'error', 'success'];
const BACKGROUNDS: UiColorName[] = ['bg', 'panel'];
// The stage's backdrop is a colour name the stage paints behind its drawing, never a block, so no words sit on it.
const NOT_BLOCKS = ['stage.backdrop'];

function blockColors(table: Record<string, { fill: string; stroke: string }> | undefined) {
  return Object.entries(table ?? {}).filter(([colorName]) => !NOT_BLOCKS.includes(colorName));
}

test('black on white has the largest contrast, 21:1', () => {
  expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21);
});

describe.each(Object.entries(THEMES))(
  '"Light, Dark and High contrast pass contrast tests": %s',
  (_name, theme) => {
    test.each(BACKGROUNDS.flatMap((background) => WORD_COLORS.map((word) => [word, background])))(
      'words in %s read well on %s',
      (word, background) => {
        const ratio = contrastRatio(theme.ui[word], theme.ui[background]);
        expect(ratio).toBeGreaterThanOrEqual(theme.minimumContrast);
      },
    );

    test.each(
      BACKGROUNDS.flatMap((background) => NON_TEXT_COLORS.map((icon) => [icon, background])),
    )('icons in %s stand out on %s', (icon, background) => {
      expect(contrastRatio(theme.ui[icon], theme.ui[background])).toBeGreaterThanOrEqual(
        NON_TEXT_CONTRAST,
      );
    });

    test.each(BACKGROUNDS)('borders can be seen on %s', (background) => {
      const ratio = contrastRatio(theme.ui.border, theme.ui[background]);
      expect(ratio).toBeGreaterThanOrEqual(BORDER_CONTRAST);
    });

    test('words read well on a selected item', () => {
      const ratio = contrastRatio(theme.ui.text, theme.ui.selected);
      expect(ratio).toBeGreaterThanOrEqual(theme.minimumContrast);
    });

    test.each(['success', 'error', 'accent'] as const)('words on a %s fill read well', (fill) => {
      const ratio = contrastRatio(theme.ui.textOnColor, theme.ui[fill]);
      expect(ratio).toBeGreaterThanOrEqual(theme.minimumContrast);
    });

    test('words on a placeholder read well on its grey', () => {
      const words = themeVariables(theme, new Map(), 'classic').get('--block-placeholder-text');
      expect(contrastRatio(words ?? '', theme.ui.border)).toBeGreaterThanOrEqual(
        theme.minimumContrast,
      );
    });

    test.each(blockColors(theme.blocks))('block words read well on %s', (_colorName, colors) => {
      expect(contrastRatio(theme.blockText, colors.fill)).toBeGreaterThanOrEqual(
        theme.minimumContrast,
      );
    });
  },
);

describe.each(Object.entries(THEMES))(
  'the Soft block style passes contrast tests: %s',
  (_name, theme) => {
    test.each(blockColors(theme.softBlocks))(
      'block words read well on %s',
      (_colorName, colors) => {
        expect(contrastRatio(theme.blockText, colors.fill)).toBeGreaterThanOrEqual(
          theme.minimumContrast,
        );
      },
    );

    test('it colours every colour name the Classic style does', () => {
      if (theme.softBlocks === undefined) return;
      expect(Object.keys(theme.softBlocks)).toEqual(Object.keys(theme.blocks));
    });
  },
);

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

const HIGH_CONTRAST_BLOCKS = blockColors(THEMES['high-contrast']?.blocks);
test.each(HIGH_CONTRAST_BLOCKS)(
  'in High contrast the outline of %s shows on its own colour and on the window',
  (_colorName, { fill, stroke }) => {
    const background = (THEMES['high-contrast'] ?? lightTheme).ui.bg;
    expect(contrastRatio(stroke, fill)).toBeGreaterThanOrEqual(NON_TEXT_CONTRAST);
    expect(contrastRatio(stroke, background)).toBeGreaterThanOrEqual(NON_TEXT_CONTRAST);
  },
);

test('High contrast asks for 7:1 and the others for 4.5:1', () => {
  expect(THEMES['high-contrast']?.minimumContrast).toBe(7);
  expect(THEMES.light?.minimumContrast).toBe(4.5);
  expect(THEMES.dark?.minimumContrast).toBe(4.5);
});
