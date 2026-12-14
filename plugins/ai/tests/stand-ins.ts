import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { BaseParts, CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PluginContents } from '@rbs/plugin-api';
import type { FeatureCheck, ServerCheckService } from '../../server-check/services';
import contents from '../main';
import info from '../plugin';

/** The server address the stand-in server check gives when the ai feature is on. */
export const SERVER = 'http://server.test';

function standIn(name: string, standInContents: PluginContents): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(standInContents) };
}

// A plugin's tests may not import another plugin, so each need is a stand-in.
function serverCheckSaying(check: FeatureCheck): PluginContents {
  const service: ServerCheckService = {
    checkFeature: () => Promise.resolve(check),
    whyOff: (reason) => `off because ${reason}`,
  };
  return {
    start: (api) => {
      api.services.provide('server-check', service);
    },
  };
}

/** Starts the ai plugin with stand-ins for its needs; the server check gives `check`. */
export function startAi(
  check: FeatureCheck = { isOn: true, address: SERVER },
  base: BaseParts = makeBaseStandIns(),
) {
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', { palettes: [{ name: 'tools', color: 'tools' }] }),
      standIn('server-check', serverCheckSaying(check)),
    ],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
}
