import type { AppWindowProps } from '@rbs/app';
import { catalog } from '../catalog';
import type { PluginOffer } from './plugin-offer';
import type { PluginSet, PluginSetView } from './plugin-set';

type SwitchParts = {
  pluginSet: Pick<PluginSet, 'turnOn' | 'turnOff'>;
  offer: Pick<PluginOffer, 'dismiss'>;
};

/** Turns plugins off for the user, who just said so: the app doesn't offer to turn them back on for the project. */
export function turnOffPlugins(parts: SwitchParts, plugins: readonly string[]): void {
  parts.offer.dismiss();
  parts.pluginSet.turnOff(plugins);
}

/** Every plugin in the catalog, with whether it is on and whether the preset picks it, joined to the plugin set's switches. */
export function makePluginSwitches(
  parts: SwitchParts,
  set: PluginSetView,
): AppWindowProps['pluginSwitches'] {
  const on = new Set(set.base.kernel.plugins.map(({ info }) => info.name));
  const list = catalog.map(({ info }) => ({
    info,
    isOn: on.has(info.name),
    isInPreset: set.preset.plugins.includes(info.name),
  }));
  return {
    list,
    turnOn: parts.pluginSet.turnOn,
    turnOff: (plugins) => {
      turnOffPlugins(parts, plugins);
    },
  };
}
