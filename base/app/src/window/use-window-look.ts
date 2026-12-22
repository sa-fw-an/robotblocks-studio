import { useEffect, useLayoutEffect } from 'react';
import { lightTheme } from '../themes/theme';
import type { BlockStyle } from '../themes/theme';
import { THEMES } from '../themes/theme-list';
import { themeVariables } from '../themes/theme-variables';
import { useMediaQuery } from './use-media-query';

// Percent of the browser's own text size, so the window still follows browser zoom.
const TEXT_SCALES: Record<string, string> = {
  small: '87.5%',
  normal: '100%',
  large: '112.5%',
  'extra-large': '125%',
};

// apps/studio/index.html reads this at the next visit, for the splash's colours.
const THEME_CHOICE_KEY = 'robotblocks-theme-choice';

/** What decides how the window looks: the user's choices, the colour defaults and the language. */
export type WindowLook = {
  themeChoice: string;
  blockStyle: BlockStyle;
  textSize: string;
  colorDefaults: ReadonlyMap<string, string>;
  language: string;
  direction: string;
};

/** The theme a theme choice shows. "Follow system" picks High contrast for "more contrast", else Light or Dark from the device. */
export function themeShown(
  themeChoice: string,
  isDarkPreferred: boolean,
  isMoreContrastPreferred: boolean,
): string {
  if (themeChoice !== 'system') return themeChoice;
  if (isMoreContrastPreferred) return 'high-contrast';
  return isDarkPreferred ? 'dark' : 'light';
}

function useThemeName(themeChoice: string): string {
  const isDarkPreferred = useMediaQuery('(prefers-color-scheme: dark)');
  const isMoreContrastPreferred = useMediaQuery('(prefers-contrast: more)');
  return themeShown(themeChoice, isDarkPreferred, isMoreContrastPreferred);
}

/** Puts the theme's CSS variables, the text size, the language and its direction on the page. All switch live. */
export function useWindowLook(look: WindowLook): void {
  const theme = THEMES[useThemeName(look.themeChoice)] ?? lightTheme;
  const { blockStyle, textSize, colorDefaults, language, direction } = look;
  useEffect(() => {
    localStorage.setItem(THEME_CHOICE_KEY, look.themeChoice);
  }, [look.themeChoice]);
  // The whole page gets them, so pickers and menus drawn outside the window get them too.
  useLayoutEffect(() => {
    const page = document.documentElement;
    for (const [name, value] of themeVariables(theme, colorDefaults, blockStyle)) {
      page.style.setProperty(name, value);
    }
    // The browser's own scrollbars and form controls follow: Light is light, Dark and High contrast are dark.
    // "only" stops a browser's own dark mode, like Chrome's or Samsung Internet's, from recolouring Light.
    page.style.colorScheme = theme === lightTheme ? 'light only' : 'dark';
    // CSS's light-dark() reads this, through look.css, in the built app too.
    page.dataset.colorScheme = theme === lightTheme ? 'light' : 'dark';
    page.style.fontSize = TEXT_SCALES[textSize] ?? '100%';
    page.lang = language;
    page.dir = direction;
  }, [theme, blockStyle, textSize, colorDefaults, language, direction]);
}
