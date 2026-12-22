import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';

test('every plugin names the group Settings › Blocks and tools lists it under', () => {
  const withoutGroup = catalog.filter((entry) => entry.info.group === undefined);

  expect(withoutGroup.map((entry) => entry.info.name)).toEqual([]);
});

test('Settings › Blocks and tools lists the exporters and importers under Files', () => {
  const files = catalog.filter((entry) => /^(export|import)-/.test(entry.info.name));

  expect(files.every((entry) => entry.info.group === 'files')).toBe(true);
});
