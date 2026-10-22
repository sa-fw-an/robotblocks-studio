// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeFindText } from '../src/index';
import { BASE_ENGLISH, makeLanguageFiles } from '../src/window/language-files';
import { BASE_LANGUAGES } from '../src/window/languages';
import { makePseudoLanguage } from '../src/window/pseudo-languages';
import { addStart, SEA_WORDS, showWindow } from './window-setup';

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

test('"On a phone the app opens and shows "Works best on a bigger screen""', async () => {
  matchOnly(['(max-width: 599px)']);

  await showWindow();

  expect(screen.getByText('Works best on a bigger screen')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
});

test('on a laptop or tablet the phone message does not show', async () => {
  matchOnly([]);

  await showWindow();

  expect(screen.queryByText('Works best on a bigger screen')).toBeNull();
});

test('the chosen theme is written to the page as CSS variables, and a change shows live', async () => {
  matchOnly([]);
  const { userSettings } = await showWindow();
  const lightBackground = pageVariable('--ui-bg');

  await act(() => userSettings.change('app.theme', 'dark'));

  expect(pageVariable('--ui-bg')).not.toBe(lightBackground);
  expect(pageVariable('--block-text')).not.toBe('');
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

test('"A pseudo-language with reversed word order lays out correctly"', async () => {
  matchOnly(['(max-width: 599px)']);
  const english = makeLanguageFiles(BASE_ENGLISH, { sea: SEA_WORDS });
  const pseudo = makePseudoLanguage('en-x-reversed', english);

  const { project } = await showWindow({ findText: makeFindText(pseudo, english) });
  project.apply(addStart('b1'));
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));

  expect(screen.getByText('screen bigger a on best Works')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'blocks to Skip' })).toBeTruthy();
  expect(screen.getByText('project Untitled')).toBeTruthy();
  // The seed's mark moved to the front, and the number went with it.
  expect(await screen.findByText(/^\d+ Seed$/)).toBeTruthy();
});

test('"A right-to-left language lays out correctly": Arabic puts the page right to left, in Arabic words', async () => {
  matchOnly([]);
  const english = makeLanguageFiles(BASE_ENGLISH, { sea: SEA_WORDS });
  const arabic = makeLanguageFiles(BASE_LANGUAGES.ar ?? {}, {});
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
