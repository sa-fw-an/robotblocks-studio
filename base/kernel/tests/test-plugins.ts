import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PluginContents, PluginInfo } from '@rbs/plugin-api';
import { makeBaseStandIns, startPlugins } from '../src/index';
import type { CatalogEntry } from '../src/index';

type TestPlugin = Partial<PluginInfo> & { contents?: PluginContents };

export function makePlugin(name: string, plugin: TestPlugin = {}): CatalogEntry {
  const { contents = {}, ...info } = plugin;
  return {
    info: {
      name,
      version: 1,
      api: PLUGIN_API_VERSION,
      title: '',
      description: '',
      needs: [],
      ...info,
    },
    load: () => Promise.resolve(contents),
  };
}

export function startTestPlugins(
  catalog: CatalogEntry[],
  chosen: string[],
  reportError: (error: Error) => void = (error) => {
    throw error;
  },
) {
  return startPlugins({ catalog, chosen, base: makeBaseStandIns(), reportError });
}

// Messages are delivered after the sender's current step, so tests wait one step.
export function messagesDelivered(): Promise<void> {
  return Promise.resolve();
}
