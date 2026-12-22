import { makeFindText, makeLanguageFiles } from '@rbs/app';
import type { TemplateBlock } from '@rbs/plugin-api';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import contents from '../../../plugins/guide/main';
import { runExample } from './example-base';
import { projectOfExamples } from './example-project';

const PLUGIN_WORDS = import.meta.glob<PlainObject>('../../../plugins/*/text/{en,es,ar}.json', {
  eager: true,
  import: 'default',
});
const BASE_WORDS = import.meta.glob<PlainObject>('../../../base/app/text/{en,es,ar}.json', {
  eager: true,
  import: 'default',
});
const TEXT_KEY = /\{([^}]+)\}/g;

const pages = contents.helpPages ?? [];

// Every word the app shows in one language, with nothing to fall back to.
function findTextIn(language: string) {
  const ofLanguage = Object.entries(PLUGIN_WORDS).filter(([path]) =>
    path.endsWith(`/${language}.json`),
  );
  const plugins = Object.fromEntries(
    ofLanguage.map(([path, words]) => [path.split('/').at(-3) ?? '', words]),
  );
  // Checked by the app at its own start: a base words file holds an object for each topic.
  const base = Object.fromEntries(
    Object.entries(BASE_WORDS[`../../../base/app/text/${language}.json`] ?? {}).flatMap(
      ([topic, words]) => (isPlainObject(words) ? [[topic, words]] : []),
    ),
  );
  return makeFindText(makeLanguageFiles(base, plugins), {});
}

function listWordKeys(): string[] {
  return pages.flatMap((page) => [
    `${page.words}.title`,
    `${page.words}.about`,
    ...page.parts.flatMap((part) => [`${part.words}.title`, `${part.words}.text`]),
  ]);
}

test.each(['en', 'es', 'ar'])('each page has its words in %s', (language) => {
  const findText = findTextIn(language);

  expect(listWordKeys().filter((key) => findText(key) === key)).toEqual([]);
});

test.each(['en', 'es', 'ar'])(
  'each button and block a page names in %s is one the app has',
  (language) => {
    const findText = findTextIn(language);
    const named = listWordKeys().flatMap((key) =>
      [...findText(key).matchAll(TEXT_KEY)].map((found) => found[1] ?? ''),
    );

    expect(named.filter((key) => findText(key) === key)).toEqual([]);
  },
);

const pagesWithBlocks = pages.flatMap((page) => {
  const examples: TemplateBlock[] = page.parts.flatMap((part) => part.example ?? []);
  return examples.length === 0 ? [] : [{ name: page.name, examples }];
});

test.each(pagesWithBlocks)(
  'the blocks to try on the $name page run together with no failed block',
  async ({ examples }) => {
    const run = await runExample(await projectOfExamples(examples));

    expect(run.problems).toEqual([]);
    expect(run.failures).toEqual([]);
  },
);

test('the first project draws and plays', async () => {
  const [first] = pagesWithBlocks;
  const run = await runExample(await projectOfExamples(first?.examples ?? []));

  expect(run.drawingCount).toBeGreaterThan(0);
  expect(run.noteCount).toBeGreaterThan(0);
});
