import { choosePlugins, findPluginsThatNeed, turnPluginsOff } from '@rbs/kernel';
import type { PresetChanges } from '@rbs/kernel';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { SHIPPED_PRESETS, findPreset } from '../src/presets/shipped-presets';
import type { Base } from '../src/start-base';
import { openProject, readTestFile, startTestBase } from './test-base';

const NO_CHANGES: PresetChanges = { pluginsOn: [], pluginsOff: [] };
const CATALOG_INFOS = catalog.map((entry) => entry.info);

function pluginsOn(base: Base): string[] {
  return base.kernel.plugins.map(({ info }) => info.name);
}

test.each(SHIPPED_PRESETS)(
  'the $id preset loads all its plugins, with none turned off',
  async (preset) => {
    const base = await startTestBase(choosePlugins(preset, NO_CHANGES), [], {
      presetSettings: preset.settings,
    });

    expect(base.kernel.turnedOff).toEqual([]);
    expect(pluginsOn(base)).toEqual(expect.arrayContaining(preset.plugins));
  },
);

// The Studio preset has every plugin on, so each one is taken away from all that could lean on it.
const STUDIO = findPreset('studio', []);
const presetSettings = STUDIO.settings;

test.each(CATALOG_INFOS.map(({ name }) => name))(
  '%s turns off and back on with a rebuild, keeping the project',
  async (plugin) => {
    const allPlugins = choosePlugins(STUDIO, NO_CHANGES);
    const base = await startTestBase(allPlugins, [], { presetSettings });
    openProject(base, readTestFile('projects/two-counters.json'));
    const onBefore = pluginsOn(base);
    const blocks = base.program.read().blocks;

    // As the Plugins screen does: turning off also turns off what needs it.
    const off = [plugin, ...findPluginsThatNeed(CATALOG_INFOS, onBefore, plugin)];
    const changes = turnPluginsOff(NO_CHANGES, off);
    const chosen = choosePlugins(STUDIO, changes);
    const without = await base.rebuild({ chosen, presetSettings });

    expect(pluginsOn(without)).not.toContain(plugin);
    expect(without.kernel.turnedOff).toEqual([]);
    expect(without.program.read().blocks).toBe(blocks);

    const back = await without.rebuild({ chosen: allPlugins, presetSettings });

    expect(pluginsOn(back)).toEqual(onBefore);
  },
);
