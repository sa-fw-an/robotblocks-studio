import { expect, test } from 'vitest';
import { makeAssetStore } from '../src/storage/asset-store';
import { makeMemoryDatabase } from './memory-database';

const PICTURE = { name: 'Cat.PNG', type: 'image/png', bytes: new Uint8Array([1, 2, 3]) };
// SHA-256 of the bytes 1, 2, 3.
const PICTURE_HASH = '039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81';

test('a stored picture gets an entry named after its bytes, ready for an addAsset change', async () => {
  const assets = makeAssetStore(makeMemoryDatabase());

  const entry = await assets.store(PICTURE);

  expect(entry).toEqual({
    id: 'a039058c6f2c0',
    name: 'Cat.PNG',
    type: 'image/png',
    size: 3,
    hash: PICTURE_HASH,
    file: 'assets/a039058c6f2c0.png',
  });
});

test('a stored file can be read back, and the same bytes give the same entry', async () => {
  const assets = makeAssetStore(makeMemoryDatabase());
  const first = await assets.store(PICTURE);
  const again = await assets.store({ ...PICTURE, bytes: new Uint8Array([1, 2, 3]) });

  expect(again).toEqual(first);
  expect(await assets.read(first)).toEqual(new Uint8Array([1, 2, 3]));
});

test('an asset this browser never stored reads as missing', async () => {
  const assets = makeAssetStore(makeMemoryDatabase());

  const bytes = await assets.read({ ...(await assets.store(PICTURE)), hash: 'unknown' });

  expect(bytes).toBeUndefined();
});

test('a file that is not a picture, a sound or a data file is refused', async () => {
  const assets = makeAssetStore(makeMemoryDatabase());

  await expect(assets.store({ ...PICTURE, type: 'text/html' })).rejects.toThrow(
    "isn't a picture, a sound or a data file",
  );
});

test('a JSON or plain text file is kept, for the data blocks to load', async () => {
  const assets = makeAssetStore(makeMemoryDatabase());
  const bytes = new TextEncoder().encode('[1, 2, 3]');

  const json = await assets.store({ name: 'heap.json', type: 'application/json', bytes });
  const text = await assets.store({ name: 'heap.txt', type: 'text/plain', bytes });

  expect(json.file).toMatch(/\.json$/);
  expect(await assets.read(text)).toEqual(bytes);
});

test('a file over 20 MB is refused', async () => {
  const assets = makeAssetStore(makeMemoryDatabase());
  const huge = new Uint8Array(20 * 1024 * 1024 + 1);

  await expect(assets.store({ ...PICTURE, bytes: huge })).rejects.toThrow('over 20 MB');
});
