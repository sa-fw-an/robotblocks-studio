import type { Kernel } from '@rbs/kernel';
import type { PluginApi } from '@rbs/plugin-api';

/** The parts of the Kernel the window and the editor draw from. */
export type KernelSnapshot = Pick<Kernel, 'registry' | 'plugins' | 'apiFor'>;

/** The Kernel as the window draws it. A part can redraw during a rebuild with the pieces it was last given, so each plugin's api is kept until the new set is drawn (03 §11.2). */
export function snapshotKernel(kernel: Kernel): KernelSnapshot {
  // A copy: stopping the plugins empties the Kernel's own list.
  const plugins = [...kernel.plugins];
  const apis = new Map<string, PluginApi>(
    plugins.map(({ info }) => [info.name, kernel.apiFor(info.name)]),
  );
  return {
    registry: kernel.registry,
    plugins,
    apiFor(plugin) {
      const api = apis.get(plugin);
      if (api === undefined) throw new Error(`${plugin} is not on`);
      return api;
    },
  };
}
