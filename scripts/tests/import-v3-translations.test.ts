import { expect, test } from 'vitest';
import { readPo } from '../read-po.ts';
import { makeV3Words, translateFromV3 } from '../v3-word-match.ts';

const PO_FILE = `# Ana Silva <ana@example.org>, 2019.
msgid ""
msgstr ""
"Last-Translator: Ana Silva <ana@example.org>\\n"

#: js/blocks.js:1
msgid "repeat"
msgstr "repetir"

#, fuzzy
msgid "forever"
msgstr "por siempre"

msgid "long "
"text"
msgstr "texto "
"largo"

msgid "empty"
msgstr ""
`;

function translate(key: string, english: string, translations: Record<string, string>) {
  return translateFromV3(key, english, makeV3Words(new Map(Object.entries(translations))), 'es');
}

test('a .po file gives its translations, without fuzzy or empty ones', () => {
  const poFile = readPo(PO_FILE);

  expect([...poFile.translations]).toEqual([
    ['repeat', 'repetir'],
    ['long text', 'texto largo'],
  ]);
});

test('a .po file gives its translators from the header', () => {
  const poFile = readPo(PO_FILE);

  expect(poFile.headerFields['Last-Translator']).toBe('Ana Silva <ana@example.org>');
  expect(poFile.headerComments).toEqual(['Ana Silva <ana@example.org>, 2019.']);
});

test('a text matches v3 exactly, then without case and punctuation', () => {
  expect(translate('logic.repeat.label', 'repeat', { repeat: 'repetir' })).toBe('repetir');
  expect(translate('window.play', 'Play', { play: 'tocar' })).toBe('Tocar');
  expect(translate('window.open', 'My projects…', { 'My Projects': 'Mis proyectos' })).toBe(
    'Mis proyectos…',
  );
});

test('a block name matches the v3 text that names the same block', () => {
  expect(translate('turtle.color.label', 'colour', { color: 'color' })).toBe('color');
  expect(translate('music.sharp.label', 'sharp ♯', { sharp: 'sostenido' })).toBe('sostenido ♯');
});

test('a text with another meaning in v3, or with a {mark}, is left to English', () => {
  expect(translate('logic.plus.slots.left', 'left', { left: 'izquierda' })).toBeUndefined();
  expect(translate('logic.random.slots.to', 'to', { to: 'para' })).toBeUndefined();
  expect(
    translate('logic.errors.noBox', 'no {name}', { 'no {name}': 'sin {name}' }),
  ).toBeUndefined();
  expect(
    translate('music.set-key.label', 'set key', {
      'set key': 'fija la clave y el modo, por ejemplo do mayor',
    }),
  ).toBeUndefined();
});
