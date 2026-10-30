import { isIconName } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';

const plugins = catalog.map((entry) => entry.info);

test.each(plugins)('the $name plugin names one of the window icons', (info) => {
  expect(isIconName(info.icon)).toBe(true);
});
