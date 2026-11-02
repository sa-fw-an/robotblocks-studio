import type { CatalogEntry } from '@rbs/kernel';
import type { PluginContents, PluginInfo } from '@rbs/plugin-api';
import { makeCatalog } from './make-catalog';

// Every plugin.ts is small plain data, so all are read up front; each main.ts loads only when on (10 §3.2).
const labels = import.meta.glob<PluginInfo>('../../../plugins/*/plugin.ts', {
  eager: true,
  import: 'default',
});
const loaders = import.meta.glob<PluginContents>('../../../plugins/*/main.ts', {
  import: 'default',
});

/** Every plugin in the repo, so the Kernel can load the chosen ones. */
export const catalog: CatalogEntry[] = makeCatalog(labels, loaders);
