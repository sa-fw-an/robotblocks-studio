import { THEMES } from '@rbs/app';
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

test('every theme has a color for every color name in the repo', async () => {
  const names = await listColorNames();
  const missing = Object.entries(THEMES).flatMap(([themeName, { blocks }]) =>
    names.filter((name) => !(name in blocks)).map((name) => `${themeName}: ${name}`),
  );

  expect(missing).toEqual([]);
});
