import type { AddedFile, AssetsApi, ProjectAsset } from '@rbs/plugin-api';
import { hashBytes } from './asset-blobs';
import type { Database } from './database';

const MOST_ASSET_BYTES = 20 * 1024 * 1024; // 05 §12, not final
// The common picture and sound types, and JSON or plain text for data files; anything else is refused (05 §12).
const ASSET_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'audio/wav',
  'audio/x-wav',
  'audio/mpeg',
  'audio/ogg',
  'audio/webm',
  'audio/mp4',
  'application/json',
  'text/plain',
];
// Enough of the hash to tell a project's files apart, short enough to read.
const ID_HASH_LENGTH = 12;
const EXTENSION = /\.([a-z0-9]{1,8})$/;

function checkAddedFile(file: AddedFile): void {
  if (!ASSET_TYPES.includes(file.type))
    throw new Error(`${file.name} isn't a picture, a sound or a data file`);
  if (file.bytes.length > MOST_ASSET_BYTES) throw new Error(`${file.name} is over 20 MB`);
}

// The id comes from the bytes, so adding the same file twice gives the same entry (05 §3.4).
function makeEntry(file: AddedFile, hash: string): ProjectAsset {
  const id = `a${hash.slice(0, ID_HASH_LENGTH)}`;
  const extension = EXTENSION.exec(file.name.toLowerCase())?.[0] ?? '';
  const { name, type } = file;
  return { id, name, type, size: file.bytes.length, hash, file: `assets/${id}${extension}` };
}

/** Keeps the pictures and sounds users add in this browser's database, once each, by hash (10 §7.1). */
export function makeAssetStore(database: Database): AssetsApi {
  return {
    async store(file) {
      checkAddedFile(file);
      const bytes = new Uint8Array(file.bytes);
      const hash = await hashBytes(bytes);
      await database.write([{ store: 'blobs', key: hash, value: bytes }]);
      return makeEntry(file, hash);
    },
    async read(asset) {
      const bytes = await database.read('blobs', asset.hash);
      return bytes instanceof Uint8Array ? bytes : undefined;
    },
  };
}
