import { listPalettes, makeFindText } from '@rbs/app';
import type { FindText, LanguageFiles } from '@rbs/app';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { startLanguageWords } from '../src/app/language-words';
import { startTestBase } from './test-base';

const allPlugins = catalog.map((entry) => entry.info.name);

async function findTextIn(language: string): Promise<FindText> {
  const words = await startLanguageWords(allPlugins, language);
  const files: LanguageFiles = words.read(language)?.plugins ?? {};
  return makeFindText(files, {});
}

test('every palette has a block with search words in English, Spanish and Arabic', async () => {
  const { kernel } = await startTestBase(allPlugins);
  for (const language of ['en', 'es', 'ar']) {
    const findText = await findTextIn(language);
    const hasSearchWords = (block: string) =>
      findText(`${block}.searchWords`) !== `${block}.searchWords`;

    const bare = listPalettes(kernel, findText, () => true)
      .flatMap((group) => group.palettes)
      .filter((palette) => !palette.entries.some((entry) => hasSearchWords(entry.fullName)))
      .map((palette) => palette.fullName);

    expect(bare, language).toEqual([]);
  }
});
