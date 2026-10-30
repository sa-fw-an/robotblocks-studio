import { createHash } from 'node:crypto';

/** A picture as our project file lists it (05 §3.4). */
export type OurAsset = {
  id: string;
  name: string;
  type: string;
  size: number;
  hash: string;
  file: string;
};

/** The pictures one v3 file holds, once each: their project entries and their bytes, by path. */
export type KeptPictures = { assets: OurAsset[]; files: Map<string, Uint8Array> };

// v3's media block holds its picture as a data: text. Only the picture kinds our asset store keeps are read (05 §12).
const PICTURE_DATA = /^data:image\/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/=]+)$/;
const EXTENSIONS: Record<string, string> = { png: 'png', jpeg: 'jpg', gif: 'gif', webp: 'webp' };
// The same id our asset store gives these bytes: "a" and the start of their hash (05 §3.4).
const ID_HASH_LENGTH = 12;

/** Keeps v3's picture as one of the project's assets, and gives back its id. Undefined when it isn't a picture we keep. */
export function keepPicture(pictures: KeptPictures, dataText: string): string | undefined {
  const match = PICTURE_DATA.exec(dataText);
  if (match === null) return undefined;
  const kind = match[1] ?? '';
  const bytes = new Uint8Array(Buffer.from(match[2] ?? '', 'base64'));
  const hash = createHash('sha256').update(bytes).digest('hex');
  const id = `a${hash.slice(0, ID_HASH_LENGTH)}`;
  if (pictures.assets.some((asset) => asset.id === id)) return id;
  const extension = EXTENSIONS[kind] ?? kind;
  const name = `picture-${String(pictures.assets.length + 1)}.${extension}`;
  const file = `assets/${id}.${extension}`;
  pictures.assets.push({ id, name, type: `image/${kind}`, size: bytes.length, hash, file });
  pictures.files.set(file, bytes);
  return id;
}
