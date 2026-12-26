import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { startTestBase } from './test-base';

// Every plugin in the catalog, so a new one is tested as soon as it exists.
const PLUGIN_NAMES = catalog.map((entry) => entry.info.name);

test.each(PLUGIN_NAMES)(
  '%s starts with only its needs, and leaves nothing behind once stopped',
  async (name) => {
    const { kernel, errors } = await startTestBase([name]);

    expect(kernel.turnedOff).toEqual([]);
    expect(kernel.plugins.map(({ info }) => info.name)).toContain(name);

    kernel.stopPlugins();

    for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
    expect(errors).toEqual([]);
  },
);
