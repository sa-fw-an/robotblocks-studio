import type { CatalogEntry } from '@rbs/kernel';
import type { PluginContents, PluginInfo } from '@rbs/plugin-api';

type Loaders = Record<string, () => Promise<PluginContents>>;

/** Pairs each plugin.ts with the main.ts next to it, as catalog entries the Kernel can load. */
export function makeCatalog(
  labelsByPath: Record<string, PluginInfo>,
  loadersByPath: Loaders,
): CatalogEntry[] {
  return Object.entries(labelsByPath).map(([labelPath, info]) => {
    const load = loadersByPath[labelPath.replace(/plugin\.ts$/, 'main.ts')];
    if (load === undefined) throw new Error(`${labelPath} has no main.ts next to it`);
    return { info, load };
  });
}
