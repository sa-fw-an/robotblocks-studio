import type { PlainValue } from '@rbs/plugin-api';
import { readOldBlocks } from './old-block';
import type { OldBlock } from './old-block';

/** An old project's blocks and its name, or the text key of why the file can't be read. */
export type OldFileRead = { blocks: OldBlock[]; title: string } | { problem: string };

// The old app's saved page keeps the project in this element, written as escaped HTML text.
const CODE_ELEMENT = /<div class="code"[^>]*>([\s\S]*?)<\/div>/;
const TITLE_ELEMENT = /<title>([\s\S]*?)<\/title>/;
const HTML_ESCAPE = /&(#\d+|#x[\da-f]+|quot|apos|lt|gt|amp);/gi;
const NAMED_ESCAPES: Record<string, string> = {
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  amp: '&',
};
const FILE_ENDING = /\.(tb|html?)$/i;

const HIGHEST_CODE_POINT = 0x10ffff;

function readNumberEscape(name: string): number {
  return name.startsWith('#x') ? parseInt(name.slice(2), 16) : Number(name.slice(1));
}

// The page escapes & < > " and ', the last as &#039; (or &#39; in older pages).
function unescapeHtml(text: string): string {
  return text.replace(HTML_ESCAPE, (escape: string, name: string) => {
    const lowerName = name.toLowerCase();
    if (!lowerName.startsWith('#')) return NAMED_ESCAPES[lowerName] ?? escape;
    const codePoint = readNumberEscape(lowerName);
    return codePoint <= HIGHEST_CODE_POINT ? String.fromCodePoint(codePoint) : escape;
  });
}

function nameFromFile(fileName: string): string {
  return fileName.replace(FILE_ENDING, '').replace(/[-_]+/g, ' ').trim();
}

// Only JSON.parse reads the text: nothing in it is ever run (05 §12). A checked boundary.
function parseJson(text: string): PlainValue | undefined {
  try {
    return JSON.parse(text) as PlainValue;
  } catch {
    return undefined;
  }
}

function readProjectText(projectText: string, title: string): OldFileRead {
  const json = parseJson(projectText);
  if (json === undefined) return { problem: 'damaged' };
  const blocks = readOldBlocks(json);
  if (blocks === undefined || blocks.length === 0) return { problem: 'notOldProject' };
  return { blocks, title };
}

function readPage(pageText: string, fileName: string): OldFileRead {
  const code = CODE_ELEMENT.exec(pageText)?.[1];
  if (code === undefined) return { problem: 'notOldProject' };
  const pageTitle = unescapeHtml(TITLE_ELEMENT.exec(pageText)?.[1] ?? '').trim();
  return readProjectText(unescapeHtml(code), pageTitle === '' ? nameFromFile(fileName) : pageTitle);
}

/** Reads an old project file: a `.tb` file of JSON, or a page the old app saved as HTML. */
export function readOldFile(fileName: string, bytes: Uint8Array): OldFileRead {
  const fileText = new TextDecoder().decode(bytes);
  if (/\.html?$/i.test(fileName)) return readPage(fileText, fileName);
  return readProjectText(fileText, nameFromFile(fileName));
}
