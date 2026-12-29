import { listLanguageNames, makeFindText } from '@rbs/app';
import { expect, test } from 'vitest';
import type { CodeService, PluginFacts } from '../../../plugins/code/services';
import { startLanguageWords } from '../src/app/language-words';
import { catalog } from '../src/catalog';
import { startTestBase } from './test-base';

const ALL = catalog.map((entry) => entry.info.name);
// The server's biggest request, BIG_REQUEST in server/ai/debug-fit.ts, holds this many characters of blocks and a
// long project too. With more it sends the list without what each block does.
const MOST_LIST_CHARACTERS = 65_000;

// All about the blocks, as the AI tools send it, in each of these languages.
async function listInLanguages(chosen: string[], languages: string[]) {
  const base = await startTestBase(chosen);
  const words = await startLanguageWords(chosen, 'en');
  const code = base.kernel.apiFor('code').services.get<CodeService>('code');
  const lists = new Map<string, PluginFacts[]>();
  for (const language of languages) {
    await words.load(language);
    base.setWords(makeFindText(words.read(language)?.plugins ?? {}, words.english.plugins));
    lists.set(language, code.listPlugins());
  }
  return lists;
}

async function listPlugins(chosen: string[], language: string) {
  return (await listInLanguages(chosen, [language])).get(language) ?? [];
}

test('every block has its words and says how it is written, or that a click opens it', async () => {
  const plugins = await listPlugins(ALL, 'en');
  const blocks = plugins.flatMap((plugin) => plugin.blocks);

  const bare = blocks.filter(
    ({ help, palette, code, trigger }) =>
      help === '' || palette === '' || (code === '' && trigger !== 'tool'),
  );
  expect(blocks.length).toBeGreaterThan(0);
  expect(bare).toEqual([]);
  expect(plugins.filter(({ description }) => description === '')).toEqual([]);
});

test('only the plugins that are on are listed, in the language of the app', async () => {
  const plugins = await listPlugins(['code', 'logic'], 'es');

  expect(plugins.map(({ name }) => name)).toEqual(['logic']);
  const repeat = plugins[0]?.blocks.find(({ name }) => name === 'logic.repeat');
  expect(repeat).toMatchObject({ label: 'repetir', palette: 'Flujo' });
});

test('a block that others go inside says so, though a click on it opens a tool', async () => {
  const plugins = await listPlugins(ALL, 'en');
  const blocks = plugins.flatMap((plugin) => plugin.blocks);

  expect(blocks.find(({ name }) => name === 'timbre.fm-synth')?.inside).toBe('timbre');
  expect(blocks.find(({ name }) => name === 'timbre.timbre')?.code).toBe(
    "timbre(name='custom', {do})",
  );
});

test('what every block does fits in one ask to the AI, in every language', async () => {
  const lists = await listInLanguages(ALL, Object.keys(listLanguageNames(false)));

  const tooLong = [...lists].flatMap(([language, plugins]) => {
    const lines = plugins
      .flatMap((plugin) => plugin.blocks)
      .map(
        ({ code, label, help, inside }) => `${code} // ${label}: ${help} Goes inside ${inside}.`,
      );
    const { length } = lines.join('\n');
    return length > MOST_LIST_CHARACTERS ? [`${language}: ${String(length)}`] : [];
  });
  expect(lists.size).toBeGreaterThan(20);
  expect(tooLong).toEqual([]);
});
