import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { SLIDES } from '../slides';
import { WELCOME_SLIDES } from '../welcome-slides';
import english from '../text/en.json' with { type: 'json' };

type Words = { [key: string]: string | Words };

// Every key in a words file, like `slides.play.title`, with its words.
function listWords(words: Words, before = ''): [string, string][] {
  return Object.entries(words).flatMap(([key, value]) =>
    typeof value === 'string' ? [[`${before}${key}`, value]] : listWords(value, `${before}${key}.`),
  );
}

function readLanguage(file: string): Words {
  // A words file is plain JSON of strings, checked by the app's translations test.
  return JSON.parse(readFileSync(new URL(`../text/${file}`, import.meta.url), 'utf8')) as Words;
}

const languageFiles = readdirSync(new URL('../text/', import.meta.url)).filter(
  (file) => file !== 'en.json',
);

// A title may stay the same, as Italian's Home does; a slide's sentences never do.
test("no language but British English keeps a slide's English sentences", () => {
  const englishWords = new Map(listWords(english));
  for (const file of languageFiles.filter((name) => name !== 'en-GB.json')) {
    const words = new Map(listWords(readLanguage(file)));
    const slideTexts = SLIDES.map(({ name }) => `slides.${name}.text`);
    for (const text of [...slideTexts, ...WELCOME_SLIDES.map((slide) => slide.text)]) {
      expect(words.get(text), `${file} ${text}`).not.toBe(englishWords.get(text));
    }
  }
});
