import type { AddedFile, ProjectAsset } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { openPlayerPage } from '../open-page';

const PICTURE: ProjectAsset = {
  id: 'a123',
  name: 'cat.png',
  type: 'image/png',
  size: 3,
  hash: '123',
  file: 'assets/a123.png',
};
const PROJECT = { format: 1, id: 'p1', title: 'Song', assets: [PICTURE] };

function pageWith(elementText: string): Uint8Array {
  const page = `<html><script type="application/json" id="rbs-project">${elementText}</script></html>`;
  return new TextEncoder().encode(page);
}

function keepInto(kept: AddedFile[]) {
  return (file: AddedFile) => {
    kept.push(file);
    return Promise.resolve(PICTURE);
  };
}

test('a page this app exported opens again as its project, with its files kept', async () => {
  const kept: AddedFile[] = [];
  // "AQID" is the base64 of the bytes 1, 2, 3.
  const data = JSON.stringify({ project: PROJECT, assets: { a123: 'AQID' } });

  const result = await openPlayerPage({ name: 'song.html', bytes: pageWith(data) }, keepInto(kept));

  expect(result).toEqual({ kind: 'project', text: JSON.stringify(PROJECT) });
  expect(kept).toEqual([{ name: 'cat.png', type: 'image/png', bytes: new Uint8Array([1, 2, 3]) }]);
});

test('a page with no project, or a broken one, is a problem so another opener may read it', async () => {
  const other = new TextEncoder().encode('<html><div class="code">[]</div></html>');

  expect(await openPlayerPage({ name: 'a.html', bytes: other }, keepInto([]))).toEqual({
    kind: 'problem',
    key: 'notOurPage',
  });
  expect(await openPlayerPage({ name: 'b.html', bytes: pageWith('{') }, keepInto([]))).toEqual({
    kind: 'problem',
    key: 'notOurPage',
  });
});
