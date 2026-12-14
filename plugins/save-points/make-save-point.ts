import type { PluginApi } from '@rbs/plugin-api';
import type { SavePoint } from './save-point';

// A file this browser no longer has is left out: restoring it shows "missing file", as opening would.
async function readFiles(api: PluginApi): Promise<Record<string, Uint8Array>> {
  const files: Record<string, Uint8Array> = {};
  for (const asset of api.program.read().assets) {
    const bytes = await api.assets.read(asset);
    if (bytes !== undefined) files[asset.hash] = bytes;
  }
  return files;
}

/** A save point of the project as it is now, with the bytes of its files. */
export async function makeSavePoint(api: PluginApi, name: string, made: Date): Promise<SavePoint> {
  const project = structuredClone(api.program.read());
  const files = await readFiles(api);
  return { id: crypto.randomUUID(), name, made: made.toISOString(), project, files };
}
