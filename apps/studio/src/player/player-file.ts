import { isPlainObject } from '@rbs/plugin-api';
import type { AssetsApi, PlainValue, Project } from '@rbs/plugin-api';
import { bytesToBase64 } from './embedded-assets';

/** The id of the element in the play-only page that holds the project and its files as JSON (05 §11.4). */
export const PROJECT_ELEMENT_ID = 'rbs-project';

const EMPTY_PROJECT_ELEMENT = `<script type="application/json" id="${PROJECT_ELEMENT_ID}"></script>`;
const PAGE_TITLE = /<title>[^<]*<\/title>/;
// The page is 2–3 MB, so the service worker keeps it on first use, not in the shell; then export works offline (10 §5.1).
const PLAYER_PAGE_URL = './assets/player/player.html';

/** What the play-only page reads from its element: the project file's text, and its files' base64 by asset id. */
export type PlayerData = { projectText: string; assetFiles: Map<string, string> };

// JSON reads `\u003c` back as "<", so no words in the project can end the script element early (05 §12).
function playerDataAsJson(project: Project, assetFiles: ReadonlyMap<string, string>): string {
  const data = { project, assets: Object.fromEntries(assetFiles) };
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** Puts a project and its files into the play-only page: as data, never as code, and its title as the page's title. */
export function fillPlayerPage(
  page: string,
  project: Project,
  assetFiles: ReadonlyMap<string, string>,
): string {
  if (!page.includes(EMPTY_PROJECT_ELEMENT)) {
    throw new Error('The play-only page has no place for a project');
  }
  const filled = `<script type="application/json" id="${PROJECT_ELEMENT_ID}">${playerDataAsJson(project, assetFiles)}</script>`;
  // Replacing with functions, so a `$` in the project is never read as a replacement pattern.
  return page
    .replace(EMPTY_PROJECT_ELEMENT, () => filled)
    .replace(PAGE_TITLE, () => `<title>${escapeHtml(project.title)}</title>`);
}

// A file this browser lacks stays out, so its block shows "missing file" in the page too (05 §12).
async function readAssetFiles(
  project: Project,
  assets: Pick<AssetsApi, 'read'>,
): Promise<Map<string, string>> {
  const assetFiles = new Map<string, string>();
  for (const asset of project.assets) {
    const bytes = await assets.read(asset);
    if (bytes !== undefined) assetFiles.set(asset.id, bytesToBase64(bytes));
  }
  return assetFiles;
}

/** Loads the app's own play-only page and puts the project and its files in it, for the HTML exporter. */
export async function makePlayerFile(
  project: Project,
  assets: Pick<AssetsApi, 'read'>,
): Promise<string> {
  const response = await fetch(PLAYER_PAGE_URL);
  if (!response.ok) throw new Error(`The play-only page did not load (${response.status})`);
  return fillPlayerPage(await response.text(), project, await readAssetFiles(project, assets));
}

function readAssetTexts(value: PlainValue | undefined): Map<string, string> {
  const assetFiles = new Map<string, string>();
  if (!isPlainObject(value)) return assetFiles;
  for (const [assetId, text] of Object.entries(value)) {
    if (typeof text === 'string') assetFiles.set(assetId, text);
  }
  return assetFiles;
}

/** Reads the page's element text back. It came from a file, so each part is checked (05 §12). */
export function readPlayerData(elementText: string): PlayerData {
  // JSON.parse only ever makes plain values; this is the page's checked boundary.
  const data = JSON.parse(elementText) as PlainValue;
  if (!isPlainObject(data)) return { projectText: '', assetFiles: new Map() };
  return {
    projectText: JSON.stringify(data.project ?? null),
    assetFiles: readAssetTexts(data.assets),
  };
}
