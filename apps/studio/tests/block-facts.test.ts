import { makeFindText } from '@rbs/app';
import { expect, test } from 'vitest';
import type { CodeService } from '../../../plugins/code/services';
import { startLanguageWords } from '../src/app/language-words';
import { catalog } from '../src/catalog';
import { startTestBase } from './test-base';

// All about the blocks, as the AI tools send it, in one language.
async function listPlugins(chosen: string[], language: string) {
  const base = await startTestBase(chosen);
  const words = await startLanguageWords(chosen, language);
  base.setWords(makeFindText(words.read(language)?.plugins ?? {}, {}));
  return base.kernel.apiFor('code').services.get<CodeService>('code').listPlugins();
}

test('every block has its words and says how it is written, or that a click opens it', async () => {
  const plugins = await listPlugins(
    catalog.map((entry) => entry.info.name),
    'en',
  );
  const blocks = plugins.flatMap((plugin) => plugin.blocks);

  const bare = blocks.filter(
    ({ help, palette, code, trigger }) =>
      help === '' || palette === '' || (code === '') !== (trigger === 'tool'),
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
