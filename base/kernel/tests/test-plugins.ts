import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PluginContents, PluginInfo } from '@rbs/plugin-api';
import { makeBaseStandIns, startPlugins } from '../src/index';
import type { BaseParts, CatalogEntry } from '../src/index';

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

// A plugin that only gives these services, by name. It stands in for a real plugin another one needs.
export function makeServicePlugin(name: string, services: Record<string, object>): CatalogEntry {
  return makePlugin(name, {
    contents: {
      start(api) {
        for (const [service, given] of Object.entries(services)) {
          api.services.provide(service, given);
        }
      },
    },
  });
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

// For tests that swap some base parts for their own, like a findText that makes up words.
export function startWithBase(catalog: CatalogEntry[], chosen: string[], base: BaseParts) {
  return startPlugins({
    catalog,
    chosen,
    base,
    reportError: (error) => {
      throw error;
    },
  });
}

// Messages are delivered after the sender's current step, so tests wait one step.
export function messagesDelivered(): Promise<void> {
  return Promise.resolve();
}
