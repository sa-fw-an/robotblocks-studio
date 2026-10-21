import type { ProjectAsset } from '@rbs/plugin-api';
import type { AssetFiles } from '@rbs/program';
import type { Database, Write } from './database';

/** The content hash of a file: SHA-256 as hex text. Equal bytes always give the same hash (05 §3.4). */
export async function hashBytes(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** The hashes of every asset stored in this browser, so a paste can copy them (05 §10). */
export async function listBlobHashes(database: Database): Promise<Set<string>> {
  const rows = await database.readAll('blobs');
  return new Set(rows.map(([hash]) => hash));
}

/** The writes that store a project's asset files once each, by hash (10 §7.1). */
export async function blobWrites(
  assets: readonly ProjectAsset[],
  assetFiles: AssetFiles,
): Promise<Write[]> {
  const writes: Write[] = [];
  for (const asset of assets) {
    const bytes = assetFiles.get(asset.file);
    if (bytes === undefined) continue;
    // A file whose bytes don't match its hash is damaged: the block shows "missing file" (05 §12).
    if ((await hashBytes(new Uint8Array(bytes))) !== asset.hash) continue;
    writes.push({ store: 'blobs', key: asset.hash, value: bytes });
  }
  return writes;
}

/** A project's asset files from browser storage, by their path in the save file. Missing ones are left out. */
export async function readAssetFiles(
  database: Database,
  assets: readonly ProjectAsset[],
): Promise<AssetFiles> {
  const files = new Map<string, Uint8Array>();
  for (const asset of assets) {
    const bytes = await database.read('blobs', asset.hash);
    if (bytes instanceof Uint8Array) files.set(asset.file, bytes);
  }
  return files;
}
