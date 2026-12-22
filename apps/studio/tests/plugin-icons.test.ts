import { isIconName } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';

const plugins = catalog.map((entry) => entry.info);

test.each(plugins)('the $name plugin names one of the window icons', (info) => {
  expect(isIconName(info.icon)).toBe(true);
});

// The import tool and the code tool, say, must not look alike in the rail and the tools list.
test('every palette and every tool has an icon of its own', async () => {
  const contents = await Promise.all(catalog.map((entry) => entry.load()));
  const icons = contents.flatMap(({ palettes = [], tools = [] }) =>
    [...palettes, ...tools].map(({ icon }) => icon),
  );

  expect(icons.filter((icon) => !isIconName(icon))).toEqual([]);
  expect(icons.filter((icon, index) => icons.indexOf(icon) !== index)).toEqual([]);
});
