import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, PluginApi } from '@rbs/plugin-api';

// The kinds of added file the load blocks read: JSON, or plain text holding JSON (05 §12).
const DATA_FILE_TYPES = ['application/json', 'text/plain'];

/** The text of each data file the project's file slots point to, by asset id. */
export type DataFiles = Map<string, string>;

function assetIdOf(file: PlainValue): string | undefined {
  return isPlainObject(file) && typeof file.asset === 'string' ? file.asset : undefined;
}

/** Reads every data file the project's file slots point to, before Play (07 §10.1). A file this browser lacks is left out. */
export async function loadDataFiles(api: PluginApi, files: DataFiles): Promise<void> {
  files.clear();
  const used = new Set(api.program.findSlotValues('file').flatMap((file) => assetIdOf(file) ?? []));
  const assets = api.program
    .read()
    .assets.filter((asset) => used.has(asset.id) && DATA_FILE_TYPES.includes(asset.type));
  for (const asset of assets) {
    const bytes = await api.assets.read(asset);
    if (bytes !== undefined) files.set(asset.id, new TextDecoder().decode(bytes));
  }
}

/** The text of a chosen data file, or undefined when none is chosen or this browser lacks it. */
export function readDataFile(files: DataFiles, file: PlainValue): string | undefined {
  const assetId = assetIdOf(file);
  return assetId === undefined ? undefined : files.get(assetId);
}
