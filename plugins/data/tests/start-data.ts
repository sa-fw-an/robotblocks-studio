import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import contents from '../main';
import info from '../plugin';

// A plugin's tests may not import another plugin, so its need, logic, is an empty stand-in (03 §13).
const logicStandIn: CatalogEntry = {
  info: {
    name: 'logic',
    version: 1,
    api: PLUGIN_API_VERSION,
    title: '',
    description: '',
    needs: [],
  },
  load: () => Promise.resolve({}),
};

/** Starts data with only its needs. `isRendering` says whether a headless render is running. */
export async function startData(isRendering = false) {
  const base = makeBaseStandIns();
  base.engine = { ...base.engine, isRendering: () => isRendering };
  return startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, logicStandIn],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
}
