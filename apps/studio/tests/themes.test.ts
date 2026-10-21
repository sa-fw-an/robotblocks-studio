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

test.each(Object.entries(THEMES))(
  'the %s theme has v3 colours for every colour name in the repo',
  async (_themeName, theme) => {
    const missing = (await listColorNames()).filter((name) => !(name in theme.blocks));

    expect(missing).toEqual([]);
  },
);
