import { isList } from '@rbs/plugin-api';
import type { AddedFile, ProjectAsset } from '@rbs/plugin-api';
import { lookUp } from './look-up';
import type { OldBlock } from './old-block';

/** The pictures and sounds an old project holds, kept as our project's assets, with each one's asset id by its `data:` text. */
export type KeptFiles = { assets: ProjectAsset[]; idOf: ReadonlyMap<string, string> };

/** Keeps a file's bytes in this browser and gives back its project entry: `api.assets.store`. */
export type StoreFile = (file: AddedFile) => Promise<ProjectAsset>;

// The old app holds a picture or sound as a `data:` text: its type, then its bytes in base64.
const DATA_TEXT = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/]*={0,2})$/;
// The picture and sound types our asset store keeps (05 §12), each with its file name ending.
const FILE_ENDINGS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
};
// The asset store refuses a file over 20 MB (05 §12); base64 writes 3 bytes as 4 letters.
const MOST_BASE64_LETTERS = (20 * 1024 * 1024 * 4) / 3;
const BASE64_BLOCK = 4;

type NamedText = { name: string | undefined; dataText: string };

// The text in a block's value: a media block's picture, or an audio file block's [name, sound].
function dataTextIn(block: OldBlock): NamedText | undefined {
  const { value } = block;
  if (typeof value === 'string') return { name: undefined, dataText: value };
  if (!isList(value) || typeof value[1] !== 'string') return undefined;
  return { name: typeof value[0] === 'string' ? value[0] : undefined, dataText: value[1] };
}

function readDataText(name: string, dataText: string): AddedFile | undefined {
  const [, type = '', base64 = ''] = DATA_TEXT.exec(dataText.replace(/\s+/g, '')) ?? [];
  const ending = lookUp(FILE_ENDINGS, type);
  // A base64 text one letter past a whole block of 4 can't be read.
  const isReadable = base64.length % BASE64_BLOCK !== 1 && base64.length <= MOST_BASE64_LETTERS;
  if (ending === undefined || !isReadable) return undefined;
  const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));
  return { name: name.includes('.') ? name : `${name}.${ending}`, type, bytes };
}

/** Keeps each picture and sound the old blocks hold, once each, in this browser and in the project. */
export async function keepFiles(blocks: OldBlock[], store: StoreFile): Promise<KeptFiles> {
  const assets: ProjectAsset[] = [];
  const idOf = new Map<string, string>();
  for (const block of blocks) {
    const found = dataTextIn(block);
    if (found === undefined || idOf.has(found.dataText)) continue;
    const file = readDataText(found.name ?? `picture-${String(assets.length + 1)}`, found.dataText);
    if (file === undefined) continue;
    const asset = await store(file);
    idOf.set(found.dataText, asset.id);
    if (!assets.some((kept) => kept.id === asset.id)) assets.push(asset);
  }
  return { assets, idOf };
}
