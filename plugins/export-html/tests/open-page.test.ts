import { strFromU8, unzipSync } from 'fflate';
import { expect, test } from 'vitest';
import { readPlayerPage } from '../open-page';

const PICTURE = {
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

test('a page this app exported reads back as a save file of its project and files', () => {
  // "AQID" is the base64 of the bytes 1, 2, 3.
  const data = JSON.stringify({ project: PROJECT, assets: { a123: 'AQID' } });

  const read = readPlayerPage(pageWith(data));

  if ('problem' in read) throw new Error(read.problem);
  const entries = unzipSync(read.bytes);
  expect(read.title).toBe('Song');
  expect(strFromU8(entries['project.json'] ?? new Uint8Array())).toBe(JSON.stringify(PROJECT));
  expect(entries['assets/a123.png']).toEqual(new Uint8Array([1, 2, 3]));
});

test('a page with no project, or a broken one, is a problem so another opener may read it', () => {
  const other = new TextEncoder().encode('<html><div class="code">[]</div></html>');

  expect(readPlayerPage(other)).toEqual({ problem: 'notOurPage' });
  expect(readPlayerPage(pageWith('{'))).toEqual({ problem: 'notOurPage' });
});

test('a file that is not base64 makes the page a problem, not an error', () => {
  const data = JSON.stringify({ project: PROJECT, assets: { a123: 'not base64!' } });

  expect(readPlayerPage(pageWith(data))).toEqual({ problem: 'notOurPage' });
});
