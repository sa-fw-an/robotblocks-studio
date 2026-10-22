import type { PlainObject } from '@rbs/plugin-api';

// One words file per language, like `text/ja.json`, all bundled with the preset cards.
const wordsFiles = import.meta.glob<PlainObject>('./text/*.json', {
  eager: true,
  import: 'default',
});

/** The preset cards' words for each language, by language code (09 §9.1). */
export const PRESET_WORDS: Readonly<Record<string, PlainObject>> = Object.fromEntries(
  Object.entries(wordsFiles).map(([path, words]) => [
    path.replace(/^.*\/(.+)\.json$/, '$1'),
    words,
  ]),
);
