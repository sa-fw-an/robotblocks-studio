import { isIconName } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';

test('each plugin names one of the window icons', () => {
  const wrong = catalog.filter(({ info }) => !isIconName(info.icon)).map(({ info }) => info.name);

  expect(wrong).toEqual([]);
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
