import type { AddedFile, Project, ProjectAsset } from '@rbs/plugin-api';
import { openOldProject } from '../open-old-project';
import english from '../text/en.json' with { type: 'json' };

/** A small old project: start, repeat 2 of a quarter-note sol 4, then forward 100. */
export const SMALL_SONG = [
  [0, ['start', {}], 100, 120, [null, 1, null]],
  [1, ['repeat', {}], 0, 0, [0, 2, 3, 11]],
  [2, ['number', { value: 2 }], 0, 0, [1]],
  [3, ['newnote', {}], 0, 0, [1, 4, 6, null]],
  [4, ['divide', {}], 0, 0, [3, 7, 8]],
  [7, ['number', { value: 1 }], 0, 0, [4]],
  [8, ['number', { value: 4 }], 0, 0, [4]],
  [6, ['pitch', {}], 0, 0, [3, 9, 10, null]],
  [9, ['solfege', { value: 'sol' }], 0, 0, [6]],
  [10, ['number', { value: 4 }], 0, 0, [6]],
  [11, ['forward', {}], 0, 0, [1, 12, null]],
  [12, ['number', { value: 100 }], 0, 0, [11]],
];

// The page writes ' by its number, 39, as &#039;.
const APOSTROPHE_NUMBER = '039';
// The old app escapes these five letters when it writes the project into its page.
const PAGE_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": `&#${APOSTROPHE_NUMBER};`,
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (letter) => PAGE_ESCAPES[letter] ?? letter);
}

/** A page as the old app's "Save as HTML" writes it, cut down to the parts that hold the project. */
export function oldPage(title: string, blocks: unknown[]): string {
  return [
    '<!DOCTYPE html><html lang="en"><head> <meta charset="utf-8">',
    `<title>${escapeHtml(title)}</title></head><body> <div id="main">`,
    `<h3 id="title">My Project - ${escapeHtml(title)}</h3>`,
    `<div class="code" id="codeBlock">${escapeHtml(JSON.stringify(blocks))}</div>`,
    '</div></body></html>',
  ].join('');
}

/** A stand-in for the asset store: it keeps each file it is given and names it by its order. */
export function makeFakeStore(kept: AddedFile[]) {
  return (file: AddedFile): Promise<ProjectAsset> => {
    kept.push(file);
    const id = `a${String(kept.length)}`;
    const size = file.bytes.length;
    return Promise.resolve({ id, name: file.name, type: file.type, size, hash: id, file: id });
  };
}

/** Finds this plugin's English words, as `api.text.find` does. */
export function findEnglish(key: string): string {
  const words: Record<string, string | undefined> = english;
  return words[key] ?? key;
}

/** Opens a file as the app does, and gives back our project, or throws when it gives a problem. */
export async function openAsProject(name: string, text: string, kept: AddedFile[] = []) {
  const bytes = new TextEncoder().encode(text);
  const opened = await openOldProject({ name, bytes }, makeFakeStore(kept), findEnglish);
  if (opened.kind !== 'project')
    throw new Error(`The file did not open: ${JSON.stringify(opened)}`);
  // A checked boundary: the opener writes this text from a Project.
  return {
    project: JSON.parse(opened.text) as Project,
    title: opened.title,
    reportLines: opened.reportLines,
  };
}
