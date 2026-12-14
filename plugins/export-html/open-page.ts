import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue } from '@rbs/plugin-api';
import { strToU8, zipSync } from 'fflate';

/** A page read back: our save file's bytes, as Save writes them, and the project's title. Or a problem, so another opener may read the page. */
export type PageRead = { bytes: Uint8Array; title: string } | { problem: 'notOurPage' };

// The page this plugin exports holds the project and its files as JSON in this element.
const PROJECT_ELEMENT = /<script type="application\/json" id="rbs-project">([\s\S]*?)<\/script>/;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
// Base64 writes 3 bytes as 4 letters, so a text one letter past a whole block can't be read.
const BASE64_BLOCK = 4;
// A save file is a zip of the project.json text and each added file at its path, like `assets/a1.png`.
const PROJECT_ENTRY = 'project.json';
// The same fixed time Save writes in every zip entry.
const ZIP_ENTRY_TIME = new Date(1980, 0, 1);
const NOT_OUR_PAGE = { problem: 'notOurPage' } as const;

// Only JSON.parse reads the text: nothing in it is ever run. A checked boundary.
function parseJson(text: string): PlainValue | undefined {
  try {
    return JSON.parse(text) as PlainValue;
  } catch {
    return undefined;
  }
}

function bytesFromBase64(text: string): Uint8Array | undefined {
  if (!BASE64.test(text) || text.length % BASE64_BLOCK === 1) return undefined;
  return Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
}

// Each added file the project lists, at its path in the save file; undefined when one can't be read.
function savedFiles(project: PlainObject, files: PlainValue): Map<string, Uint8Array> | undefined {
  const saved = new Map<string, Uint8Array>();
  const assets = isList(project.assets) ? project.assets : [];
  for (const asset of assets) {
    if (!isPlainObject(asset) || typeof asset.id !== 'string') return undefined;
    const base64 = isPlainObject(files) ? files[asset.id] : undefined;
    // A file the browser lacked when the page was made stays out, so its block shows "missing file".
    if (base64 === undefined) continue;
    const bytes = typeof base64 === 'string' ? bytesFromBase64(base64) : undefined;
    if (bytes === undefined || typeof asset.file !== 'string') return undefined;
    saved.set(asset.file, bytes);
  }
  return saved;
}

/** Reads a page this plugin exported back into our save file, for the app to open the normal way. */
export function readPlayerPage(page: Uint8Array): PageRead {
  const elementText = PROJECT_ELEMENT.exec(new TextDecoder().decode(page))?.[1];
  const data = elementText === undefined ? undefined : parseJson(elementText);
  if (!isPlainObject(data) || !isPlainObject(data.project)) return NOT_OUR_PAGE;
  const files = savedFiles(data.project, data.assets ?? {});
  if (files === undefined) return NOT_OUR_PAGE;
  const entries: Record<string, Uint8Array> = {
    [PROJECT_ENTRY]: strToU8(JSON.stringify(data.project)),
    ...Object.fromEntries(files),
  };
  const title = typeof data.project.title === 'string' ? data.project.title : '';
  return { bytes: zipSync(entries, { mtime: ZIP_ENTRY_TIME }), title };
}
