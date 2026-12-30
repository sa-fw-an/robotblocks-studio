import { listLanguageNames, makeFindText } from '@rbs/app';
import { expect, test } from 'vitest';
import type { CodeService, PluginFacts } from '../../../plugins/code/services';
import { startLanguageWords } from '../src/app/language-words';
import { catalog } from '../src/catalog';
import { askServer } from './ask-server';
import { readExampleFile, readExampleList } from './example-base';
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
  const offPlugins = new Map<string, Omit<PluginFacts, 'blocks'>[]>();
  for (const language of languages) {
    await words.load(language);
    const findText = makeFindText(words.read(language)?.plugins ?? {}, words.english.plugins);
    base.setWords(findText);
    lists.set(language, code.listPlugins());
    const off = catalog.map(({ info: { name, title, description } }) => ({
      name,
      title: findText(title),
      description: findText(description),
    }));
    offPlugins.set(language, off);
  }
  return { lists, offPlugins };
}

async function listPlugins(chosen: string[], language: string) {
  return (await listInLanguages(chosen, [language])).lists.get(language) ?? [];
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
  const pitch = blocks.find(({ name }) => name === 'music.pitch');
  expect(pitch?.inside).toMatch(/^playNote, defineMode, /);
  expect(blocks.find(({ name }) => name === 'timbre.timbre')?.code).toBe(
    "timbre(name='custom', {do})",
  );
});

test('what every block does fits in one ask to the AI, and the server loses none of it, in every language', async () => {
  const { lists, offPlugins } = await listInLanguages(ALL, Object.keys(listLanguageNames(false)));

  const tooLong = [...lists].flatMap(([language, plugins]) => {
    const lines = plugins
      .flatMap((plugin) => plugin.blocks)
      .map(
        ({ code, label, help, inside }) =>
          `${code} // ${label}: ${help} Goes inside: ${inside.replaceAll(', ', '(…), ')}(…).`,
      );
    const { length } = lines.join('\n');
    return length > MOST_LIST_CHARACTERS ? [`${language}: ${String(length)}`] : [];
  });
  expect(lists.size).toBeGreaterThan(20);
  expect(tooLong).toEqual([]);

  const sent = [...lists].map(([language, plugins]) => ({
    plugins,
    offPlugins: offPlugins.get(language) ?? [],
  }));
  expect(askServer(sent, []).read).toEqual(sent);
});

test('the server refuses the code of no example: each is a program that works', async () => {
  const base = await startTestBase(ALL);
  const code = base.kernel.apiFor('code').services.get<CodeService>('code');
  const examples = readExampleList().map(({ file }) => file);
  const codes = examples.map((file) => {
    base.program.open(readExampleFile(file));
    return code.write();
  });

  const { problems } = askServer([{ plugins: code.listPlugins(), offPlugins: [] }], codes);

  expect(problems).toHaveLength(examples.length);
  expect(examples.filter((_file, index) => problems[index] !== '')).toEqual([]);
}, 120_000);
