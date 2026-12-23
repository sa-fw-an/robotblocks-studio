import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import darkTheme from '../../../base/app/src/themes/dark.json' with { type: 'json' };
import highContrastTheme from '../../../base/app/src/themes/high-contrast.json' with { type: 'json' };
import lightTheme from '../../../base/app/src/themes/light.json' with { type: 'json' };

function readText(path: string): string {
  return readFileSync(new URL(path, import.meta.url), 'utf8');
}

const PAGE = readText('../index.html');
const FIRST_COLORS = readText('../../../base/app/src/themes/first-paint.css');

// The three themes a user can choose, then the two that "Follow system" can pick instead of Light.
const THEMES_IN_ORDER = [lightTheme, darkTheme, highContrastTheme, darkTheme, highContrastTheme];

function valuesOf(variable: string): string[] {
  const matches = FIRST_COLORS.matchAll(new RegExp(`${variable}: (#\\w+);`, 'g'));
  return [...matches].map((match) => (match[1] ?? '').toUpperCase());
}

test('the page itself shows the logo and the name, inside the element the app draws over', () => {
  const root = /<div id="root">([\s\S]*?)<script/.exec(PAGE)?.[1];

  expect(root).toContain('class="rbs-splash-logo"');
  expect(root).toContain('<p>RobotBlocks Studio</p>');
});

test('the splash draws the same shapes as the icon, so the two logos never differ', () => {
  const shapes = [...readText('../public/favicon.svg').matchAll(/ d="([^"]+)"/g)];

  expect(shapes).toHaveLength(4);
  for (const [shape] of shapes) expect(PAGE).toContain(shape);
});

test("the splash has each theme's own page and text colors, so nothing flashes when the app draws", () => {
  expect(valuesOf('--rbs-first-bg')).toEqual(THEMES_IN_ORDER.map((theme) => theme.ui.bg));
  expect(valuesOf('--rbs-first-text')).toEqual(THEMES_IN_ORDER.map((theme) => theme.ui.text));
});
