// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeFindText } from '../src/index';
import { BASE_ENGLISH, makeLanguageFiles } from '../src/window/language-files';
import { loadBaseWords } from '../src/window/languages';
import { makePseudoLanguage } from '../src/window/pseudo-languages';
import { showWindow } from './window-setup';
import { addStart, SEA_WORDS } from './sea-pieces';
import { fakePhoneScreen } from './window-fakes';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// Pretends the browser matches only the media queries listed.
function matchOnly(matchingQueries: string[]): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: matchingQueries.includes(query),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function pageVariable(name: string): string {
  return document.documentElement.style.getPropertyValue(name);
}

test('the chosen theme is written to the page as CSS variables, and a change shows live', async () => {
  matchOnly([]);
  const { userSettings } = await showWindow();
  const lightBackground = pageVariable('--ui-bg');

  await act(() => userSettings.change('app.theme', 'dark'));

  expect(pageVariable('--ui-bg')).not.toBe(lightBackground);
  expect(pageVariable('--block-text')).not.toBe('');
});

test("the browser's own scrollbars and form controls follow the theme, and its own dark mode never recolours Light", async () => {
  matchOnly([]);
  const { userSettings } = await showWindow();
  const inLight = document.documentElement.style.colorScheme;

  await act(() => userSettings.change('app.theme', 'dark'));
  const inDark = document.documentElement.style.colorScheme;
  await act(() => userSettings.change('app.theme', 'high-contrast'));

  expect([inLight, inDark, document.documentElement.style.colorScheme]).toEqual([
    'light only',
    'dark',
    'dark',
  ]);
});

test('the page names its colour scheme, light or dark, for the light-dark() colours in CSS', async () => {
  matchOnly([]);
  const { userSettings } = await showWindow();
  const inLight = document.documentElement.dataset.colorScheme;

  await act(() => userSettings.change('app.theme', 'high-contrast'));

  expect([inLight, document.documentElement.dataset.colorScheme]).toEqual(['light', 'dark']);
});

test('"Follow system" picks High contrast when the device asks for more contrast', async () => {
  matchOnly(['(prefers-contrast: more)']);
  await showWindow({ stored: { 'app.theme': 'high-contrast' } });
  const highContrastBackground = pageVariable('--ui-bg');
  cleanup();

  await showWindow({ stored: { 'app.theme': 'system' } });

  expect(pageVariable('--ui-bg')).toBe(highContrastBackground);
});

test('"Text size and block size change live": text size scales the page', async () => {
  matchOnly([]);
  const { userSettings } = await showWindow();

  await act(() => userSettings.change('app.textSize', 'extra-large'));

  expect(document.documentElement.style.fontSize).toBe('125%');
});

test('the page language follows the language setting', async () => {
  matchOnly([]);

  await showWindow();

  expect(document.documentElement.lang).toBe('en');
  expect(document.documentElement.dir).toBe('ltr');
});

test('the page language is the language the words are in, while a newly chosen one loads', async () => {
  matchOnly([]);

  await showWindow({ wordsLanguage: 'de' });

  expect(document.documentElement.lang).toBe('de');
});

test('"A pseudo-language with reversed word order lays out correctly"', async () => {
  fakePhoneScreen();
  const english = makeLanguageFiles(BASE_ENGLISH, { sea: SEA_WORDS });
  const pseudo = makePseudoLanguage('en-x-reversed', english);

  const { project } = await showWindow({ findText: makeFindText(pseudo, english) });
  project.apply(addStart('b1'));
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));

  expect(screen.getByRole('navigation', { name: 'Views' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'blocks to Skip' })).toBeTruthy();
  expect(screen.getByText('project Untitled')).toBeTruthy();
  // The seed's mark moved to the front, and the number went with it.
  expect(await screen.findByText(/^\d+ Seed$/)).toBeTruthy();
});

test('"A right-to-left language lays out correctly": Arabic puts the page right to left, in Arabic words', async () => {
  matchOnly([]);
  const english = makeLanguageFiles(BASE_ENGLISH, { sea: SEA_WORDS });
  const arabic = makeLanguageFiles(await loadBaseWords('ar'), {});
  const findText = makeFindText(arabic, english);

  await showWindow({ findText });

  expect(document.documentElement.dir).toBe('rtl');
  expect(screen.getByRole('button', { name: findText('window.play') })).toBeTruthy();
  expect(findText('window.play')).not.toBe('Play');
});

test('"A right-to-left pseudo-language lays out correctly": English words, with the page right to left', async () => {
  matchOnly([]);
  const english = makeLanguageFiles(BASE_ENGLISH, { sea: SEA_WORDS });

  await showWindow({ findText: makeFindText(makePseudoLanguage('en-x-rtl', english), english) });

  expect(document.documentElement.dir).toBe('rtl');
  expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
});

test('the chosen theme is kept for the splash of the next visit', async () => {
  const { userSettings } = await showWindow();
  expect(localStorage.getItem('robotblocks-theme-choice')).toBe('light');

  await act(() => userSettings.change('app.theme', 'dark'));

  expect(localStorage.getItem('robotblocks-theme-choice')).toBe('dark');
});
