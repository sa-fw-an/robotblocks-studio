import { choosePlugins, findPluginsThatNeed, turnPluginsOff, turnPluginsOn } from '@rbs/kernel';
import type { Preset, PresetChanges } from '@rbs/kernel';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { SHIPPED_PRESETS } from '../src/presets/shipped-presets';
import type { Base } from '../src/start-base';
import { openProject, readTestFile, startTestBase } from './test-base';

const NO_CHANGES: PresetChanges = { pluginsOn: [], pluginsOff: [] };
const CATALOG_INFOS = catalog.map((entry) => entry.info);

// Every preset with every plugin in the catalog, so new plugins are tested as soon as they exist (12 §7).
const PRESET_AND_PLUGIN = SHIPPED_PRESETS.flatMap((preset) =>
  CATALOG_INFOS.map((info) => ({ preset, plugin: info.name })),
);

// Studio lists plugins other lanes are still building; the Kernel turns those off (03 §10.2).
function notInCatalog(preset: Preset) {
  return preset.plugins
    .filter((plugin) => !CATALOG_INFOS.some((info) => info.name === plugin))
    .map((plugin) => ({ plugin, reason: 'notInCatalog' }));
}

function pluginsOn(base: Base): string[] {
  return base.kernel.plugins.map(({ info }) => info.name);
}

async function startPreset(preset: Preset) {
  const chosen = choosePlugins(preset, NO_CHANGES);
  const base = await startTestBase(chosen, [], { presetSettings: preset.settings });
  openProject(base, readTestFile('projects/two-counters.json'));
  return base;
}

// As the Plugins screen does: turning off also turns off what needs it (03 §11.1).
function flip(preset: Preset, base: Base, plugin: string): PresetChanges {
  const on = pluginsOn(base);
  if (!on.includes(plugin)) return turnPluginsOn(preset, NO_CHANGES, [plugin]);
  return turnPluginsOff(NO_CHANGES, [plugin, ...findPluginsThatNeed(CATALOG_INFOS, on, plugin)]);
}

test.each(SHIPPED_PRESETS)(
  'the $id preset loads all its plugins, with none turned off',
  async (preset) => {
    const base = await startPreset(preset);
    const missing = notInCatalog(preset);
    const built = preset.plugins.filter((plugin) => !missing.some((off) => off.plugin === plugin));

    expect(base.kernel.turnedOff).toEqual(missing);
    expect(pluginsOn(base)).toEqual(expect.arrayContaining(built));
  },
);

async function flipWithRebuild(base: Base, preset: Preset, plugin: string): Promise<Base> {
  const changes = flip(preset, base, plugin);
  return base.rebuild({ chosen: choosePlugins(preset, changes), presetSettings: preset.settings });
}

test.each(PRESET_AND_PLUGIN)(
  'in $preset.id, $plugin turns on or off with a rebuild, keeping the project',
  async ({ preset, plugin }) => {
    const base = await startPreset(preset);
    const wasOn = pluginsOn(base).includes(plugin);
    const blocks = base.program.read().blocks;

    const flipped = await flipWithRebuild(base, preset, plugin);

    expect(pluginsOn(flipped).includes(plugin)).toBe(!wasOn);
    expect(flipped.kernel.turnedOff).toEqual(notInCatalog(preset));
    expect(flipped.program.read().blocks).toBe(blocks);
  },
);

test.each(PRESET_AND_PLUGIN)(
  'in $preset.id, turning $plugin back gives the same plugins as before',
  async ({ preset, plugin }) => {
    const base = await startPreset(preset);
    const onBefore = pluginsOn(base);
    const flipped = await flipWithRebuild(base, preset, plugin);

    const back = await flipped.rebuild({
      chosen: choosePlugins(preset, NO_CHANGES),
      presetSettings: preset.settings,
    });

    expect(pluginsOn(back)).toEqual(onBefore);
  },
);
