import type { ProjectAsset } from '@rbs/plugin-api';
import type { AssetFiles } from '@rbs/program';

/** Reads one of an example's asset files by its path in the project, like `assets/a1.png`. */
export type ReadAssetFile = (path: string) => Promise<Uint8Array | undefined>;

/** An example's asset files, by their path in the project, read the way a save file holds them. */
export async function readExampleAssets(
  assets: readonly ProjectAsset[],
  readAssetFile: ReadAssetFile,
): Promise<AssetFiles> {
  const files = new Map<string, Uint8Array>();
  for (const asset of assets) {
    const bytes = await readAssetFile(asset.file);
    if (bytes !== undefined) files.set(asset.file, bytes);
  }
  return files;
}
