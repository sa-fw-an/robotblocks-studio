import { readFileSync } from 'node:fs';
import { makeEmptyProject, readSaveFile } from '@rbs/program';
import type { ProjectAsset } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { readPlayerPage } from '../../../plugins/export-html/open-page';
import { makeEmbeddedAssets } from '../src/player/embedded-assets';
import {
  PROJECT_ELEMENT_ID,
  fillPlayerPage,
  makePlayerFile,
  readPlayerData,
} from '../src/player/player-file';

const PAGE = readFileSync(new URL('../player.html', import.meta.url), 'utf8');

function makeProject(title: string) {
  return makeEmptyProject({ id: 'p1', title, now: '2026-10-22T00:00:00Z', appVersion: '0.1.0' });
}

const NO_FILES = new Map<string, string>();

afterEach(() => {
  vi.unstubAllGlobals();
});

// Reads the element's text back the way the play-only page does.
function readDataBack(page: string) {
  const start = page.indexOf(`id="${PROJECT_ELEMENT_ID}">`) + `id="${PROJECT_ELEMENT_ID}">`.length;
  return readPlayerData(page.slice(start, page.indexOf('</script>', start)));
}

function readProjectBack(page: string): unknown {
  return JSON.parse(readDataBack(page).projectText);
}

test('the play-only page has an empty place for the project, as data', () => {
  expect(PAGE).toContain(`<script type="application/json" id="${PROJECT_ELEMENT_ID}"></script>`);
});

test('the exported page holds the project as JSON that reads back the same', () => {
  const project = makeProject('Song');

  const page = fillPlayerPage(PAGE, project, NO_FILES);

  expect(readProjectBack(page)).toEqual(project);
  expect(page).toContain('<title>Song</title>');
});

test('words in the project can never end the script element or add markup to the page', () => {
  const project = makeProject('</script><script>alert(1)</script> & $& "x"');

  const page = fillPlayerPage(PAGE, project, NO_FILES);

  expect(page.match(/<\/script>/g)).toHaveLength(PAGE.match(/<\/script>/g)?.length ?? 0);
  expect(page).toContain(
    '<title>&lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt; &amp; $&amp; &quot;x&quot;</title>',
  );
  expect(readProjectBack(page)).toEqual(project);
});

test('a page with no place for a project is refused', () => {
  expect(() => fillPlayerPage('<html></html>', makeProject('Song'), NO_FILES)).toThrow(/no place/);
});

test('an exported page holds the added pictures and sounds, and the page reads their bytes back', async () => {
  const picture: ProjectAsset = {
    id: 'a1',
    name: 'drum.png',
    type: 'image/png',
    size: 4,
    hash: 'h1',
    file: 'assets/a1.png',
  };
  const lacking: ProjectAsset = { ...picture, id: 'a2', hash: 'h2' };
  const project = { ...makeProject('Song'), assets: [picture, lacking] };
  const bytes = new Uint8Array([0, 60, 200, 255]);
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(PAGE)));

  const page = await makePlayerFile(project, {
    read: (asset) => Promise.resolve(asset.id === 'a1' ? bytes : undefined),
  });

  const pageAssets = makeEmbeddedAssets(readDataBack(page).assetFiles);
  expect(await pageAssets.read(picture)).toEqual(bytes);
  expect(await pageAssets.read(lacking)).toBeUndefined();
  expect(readProjectBack(page)).toEqual(project);
});

test('the exported page reads back in the HTML plugin as a save file of the same project and files', () => {
  const asset: ProjectAsset = {
    id: 'a1',
    name: 'cat.png',
    type: 'image/png',
    size: 3,
    hash: 'h1',
    file: 'assets/a1.png',
  };
  const project = { ...makeProject('Song'), assets: [asset] };
  // "AQID" is the base64 of the bytes 1, 2, 3.
  const page = fillPlayerPage(PAGE, project, new Map([['a1', 'AQID']]));

  const read = readPlayerPage(new TextEncoder().encode(page));

  if ('problem' in read) throw new Error(read.problem);
  const saved = readSaveFile(read.bytes);
  expect(JSON.parse(saved.projectText)).toEqual(project);
  expect(saved.assetFiles.get('assets/a1.png')).toEqual(new Uint8Array([1, 2, 3]));
});
