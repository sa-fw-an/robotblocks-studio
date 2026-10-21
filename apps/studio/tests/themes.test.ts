import { lightTheme } from '@rbs/app';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';

async function listColorNames(): Promise<string[]> {
  const names: string[] = [];
  for (const entry of catalog) {
    const contents = await entry.load();
    const shortNames = Object.keys(contents.colors ?? {});
    names.push(...shortNames.map((color) => `${entry.info.name}.${color}`));
  }
  return names;
}

test('the Light theme has v3 colours for every colour name in the repo', async () => {
  const missing = (await listColorNames()).filter((name) => !(name in lightTheme.blocks));

  expect(missing).toEqual([]);
});
