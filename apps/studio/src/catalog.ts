import type { CatalogEntry } from '@rbs/kernel';
import type { PluginContents, PluginInfo } from '@rbs/plugin-api';

// Every plugin.ts is small plain data, so all are read up front; each main.ts loads only when on (10 §3.2).
const labels = import.meta.glob<PluginInfo>('../../../plugins/*/plugin.ts', {
  eager: true,
  import: 'default',
});
const loaders = import.meta.glob<PluginContents>('../../../plugins/*/main.ts', {
  import: 'default',
});

function findLoader(labelPath: string): CatalogEntry['load'] {
  const loader = loaders[labelPath.replace(/plugin\.ts$/, 'main.ts')];
  if (loader === undefined) throw new Error(`${labelPath} has no main.ts next to it`);
  return loader;
}

/** Every plugin in the repo, so the Kernel can load the chosen ones. */
export const catalog: CatalogEntry[] = Object.entries(labels).map(([labelPath, info]) => ({
  info,
  load: findLoader(labelPath),
}));
