import type { Project } from '@rbs/plugin-api';

/** The id of the element in the play-only page that holds the project as JSON (05 §11.4). */
export const PROJECT_ELEMENT_ID = 'rbs-project';

const EMPTY_PROJECT_ELEMENT = `<script type="application/json" id="${PROJECT_ELEMENT_ID}"></script>`;
const PAGE_TITLE = /<title>[^<]*<\/title>/;
// The page is 2–3 MB, so the service worker keeps it on first use, not in the shell; then export works offline (10 §5.1).
const PLAYER_PAGE_URL = './assets/player/player.html';

// JSON reads `\u003c` back as "<", so no words in the project can end the script element early (05 §12).
function projectAsData(project: Project): string {
  return JSON.stringify(project).replaceAll('<', '\\u003c');
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** Puts a project into the play-only page: its JSON as data, never as code, and its title as the page's title. */
export function fillPlayerPage(page: string, project: Project): string {
  if (!page.includes(EMPTY_PROJECT_ELEMENT)) {
    throw new Error('The play-only page has no place for a project');
  }
  const filled = `<script type="application/json" id="${PROJECT_ELEMENT_ID}">${projectAsData(project)}</script>`;
  // Replacing with functions, so a `$` in the project is never read as a replacement pattern.
  return page
    .replace(EMPTY_PROJECT_ELEMENT, () => filled)
    .replace(PAGE_TITLE, () => `<title>${escapeHtml(project.title)}</title>`);
}

/** Loads the app's own play-only page and puts the project in it, for the HTML exporter. */
export async function makePlayerFile(project: Project): Promise<string> {
  const response = await fetch(PLAYER_PAGE_URL);
  if (!response.ok) throw new Error(`The play-only page did not load (${response.status})`);
  return fillPlayerPage(await response.text(), project);
}
