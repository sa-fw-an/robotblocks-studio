import { expect, test } from 'vitest';
import { contrastRatio } from '../../src/themes/contrast';
import { THEMES } from '../../src/themes/theme-list';
import { lightTheme } from '../../src/index';
import { fallbackColors, themeVariables } from '../../src/themes/theme-variables';

const NO_DEFAULTS = new Map<string, string>();

test('a theme writes a CSS variable for every window colour and for block words', () => {
  const variables = themeVariables(lightTheme, NO_DEFAULTS, 'classic');

  expect(variables.get('--ui-bg')).toBe('#F3F5F2');
  expect(variables.get('--ui-shadow')).toBe('#13201A12');
  expect(variables.get('--ui-textOnColor')).toBe('#FFFFFF');
  expect(variables.get('--block-text')).toBe('#282828');
});

test('Dark dims the stage a little; Light and High contrast show it as drawn', () => {
  const brightness = (name: string) =>
    themeVariables(THEMES[name] ?? lightTheme, NO_DEFAULTS, 'soft').get('--stage-brightness');

  expect(brightness('dark')).toBe('0.88');
  expect(brightness('light')).toBe('1');
  expect(brightness('high-contrast')).toBe('1');
});

test('a colour name the theme lists uses the theme table, not the plugin default', () => {
  const variables = themeVariables(
    THEMES.dark ?? lightTheme,
    new Map([['stage.backdrop', '#FFFFFF']]),
    'classic',
  );

  expect(variables.get('--block-stage-backdrop-fill')).toBe('#1C1F28');
  expect(variables.get('--block-stage-backdrop-stroke')).toBe('#14161D');
});

test('a colour name the theme does not list gets colours from the plugin default', () => {
  const variables = themeVariables(lightTheme, new Map([['sea.waves', '#FFB000']]), 'classic');

  expect(variables.get('--block-sea-waves-fill')).toBe('#FFB000');
  expect(variables.get('--block-sea-waves-stroke')).toBe(
    variables.get('--block-sea-waves-highlight'),
  );
});

test.each(Object.entries(THEMES))(
  'the fallback rule keeps block words readable in %s',
  (_name, theme) => {
    const colors = fallbackColors('#3366CC', theme);

    expect(contrastRatio(colors.fill, theme.blockText)).toBeGreaterThanOrEqual(
      theme.minimumContrast,
    );
  },
);

test('a plugin default that is not a colour like #D98A43 is refused', () => {
  expect(() => themeVariables(lightTheme, new Map([['sea.waves', 'blue']]), 'soft')).toThrow(
    'blue',
  );
});

test('the Block style setting switches block colours between Soft and Classic', () => {
  const soft = themeVariables(lightTheme, NO_DEFAULTS, 'soft');
  const classic = themeVariables(lightTheme, NO_DEFAULTS, 'classic');

  expect(classic.get('--block-logic-flow-fill')).toBe(lightTheme.blocks['logic.flow']?.fill);
  expect(soft.get('--block-logic-flow-fill')).toBe(lightTheme.softBlocks?.['logic.flow']?.fill);
  expect(soft.get('--block-logic-flow-fill')).not.toBe(classic.get('--block-logic-flow-fill'));
});

test('High contrast has no Soft colours, so Soft shows its strict Classic ones', () => {
  const highContrast = THEMES['high-contrast'] ?? lightTheme;

  const soft = themeVariables(highContrast, NO_DEFAULTS, 'soft');

  expect(soft.get('--block-logic-flow-fill')).toBe(highContrast.blocks['logic.flow']?.fill);
});
