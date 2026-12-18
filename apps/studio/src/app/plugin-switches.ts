import type { AppWindowProps } from '@rbs/app';
import { catalog } from '../catalog';
import type { PluginSet, PluginSetView } from './plugin-set';

/** Every plugin in the catalog, with whether it is on and whether the preset picks it, joined to the plugin set's switches. */
export function makePluginSwitches(
  pluginSet: Pick<PluginSet, 'turnOn' | 'turnOff'>,
  set: PluginSetView,
): AppWindowProps['pluginSwitches'] {
  const on = new Set(set.base.kernel.plugins.map(({ info }) => info.name));
  const list = catalog.map(({ info }) => ({
    info,
    isOn: on.has(info.name),
    isInPreset: set.preset.plugins.includes(info.name),
  }));
  return { list, turnOn: pluginSet.turnOn, turnOff: pluginSet.turnOff };
}
