import { expect, test } from 'vitest';
import { contrastRatio } from '../../src/themes/contrast';
import { THEMES } from '../../src/themes/theme-list';
import { lightTheme } from '../../src/index';
import { fallbackColors, themeVariables } from '../../src/themes/theme-variables';

const NO_DEFAULTS = new Map<string, string>();

test('a theme writes a CSS variable for every window colour and for block words', () => {
  const variables = themeVariables(lightTheme, NO_DEFAULTS);

  expect(variables.get('--ui-bg')).toBe('#F3F5F2');
  expect(variables.get('--ui-shadow')).toBe('#13201A12');
  expect(variables.get('--ui-textOnColor')).toBe('#FFFFFF');
  expect(variables.get('--block-text')).toBe('#282828');
});

test('a colour name the theme lists uses the theme table, not the plugin default', () => {
  const variables = themeVariables(THEMES.dark ?? lightTheme, new Map([['logic.flow', '#D98A43']]));

  expect(variables.get('--block-logic-flow-fill')).toBe('#5D4037');
  expect(variables.get('--block-logic-flow-stroke')).toBe('#3E2723');
});

test('a colour name the theme does not list gets colours from the plugin default', () => {
  const variables = themeVariables(lightTheme, new Map([['sea.waves', '#FFB000']]));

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
  expect(() => themeVariables(lightTheme, new Map([['sea.waves', 'blue']]))).toThrow('blue');
});
