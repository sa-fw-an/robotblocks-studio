import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { Project, ProjectAsset } from '@rbs/plugin-api';
import contents from '../main';
import info from '../plugin';

// A plugin's tests may not import another plugin, so its need, logic, is an empty stand-in.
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

/** A project file's added files, each with its bytes in this browser, or none when the browser lacks them. */
export type AddedFiles = { asset: ProjectAsset; text: string | undefined }[];

function projectWith(files: AddedFiles): Project {
  const made = '2026-10-22T00:00:00Z';
  const empty = { format: 1, id: 'p_test', title: '', created: made, modified: made, app: '' };
  const assets = files.map((file) => file.asset);
  return { ...empty, plugins: [], settings: {}, pluginData: {}, assets, stacks: [], blocks: {} };
}

/** Starts data with only its needs. `isRendering` says whether a headless render is running; every added file is in a file slot. */
export async function startData(
  isRendering = false,
  files: AddedFiles = [],
  serverAddress: string | null = null,
) {
  const base = makeBaseStandIns();
  base.engine = {
    ...base.engine,
    isRendering: () => isRendering,
    holdRunUntil: (ready) => ready.then(() => undefined),
  };
  base.server = { ...base.server, address: () => serverAddress };
  base.program = {
    read: () => projectWith(files),
    apply: () => undefined,
    findSlotValues: () => files.map((file) => ({ asset: file.asset.id })),
  };
  base.assets = {
    store: () => Promise.reject(new Error('Not in this test')),
    read: (asset) => {
      const text = files.find((file) => file.asset.id === asset.id)?.text;
      return Promise.resolve(text === undefined ? undefined : new TextEncoder().encode(text));
    },
  };
  return startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, logicStandIn],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
}
