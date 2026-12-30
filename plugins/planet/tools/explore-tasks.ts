import { readToken } from '../own-projects';
import { fetchZip, reportProject } from '../explore-calls';
import { addMine, newMine } from '../planet-memory';
import { fetchSave, remixProject } from '../project-calls';
import type { SharedProject } from '../read-projects';
import type { Remixed } from '../read-versions';
import { remixedToSave } from '../save-text';
import {
  openAndWatch,
  openFetched,
  openSaveFile,
  readProblem,
  trackIfMine,
  withSession,
} from './task-parts';
import type { TaskParts } from './task-parts';

// The server names each new remix this way, in every language, until its maker names it.
const REMIX_NAME_START = 'Remix of ';

/** A project on Planet named by its repo and title, which is all opening and reporting need. */
export type NamedProject = Pick<SharedProject, 'repoName' | 'title'>;

/** Opens a project's newest version. One of mine is tracked again, so its next moments can be saved; anyone
 * else's is just to look at. */
export async function openTask(parts: TaskParts, project: NamedProject) {
  const { api, server } = parts;
  const save = await fetchSave(server, project.repoName, readToken(parts.planet));
  const { problem, isReplaced } = await openAndWatch(api, () =>
    openFetched(api, save, project.title),
  );
  if (isReplaced) trackIfMine(parts, project.repoName, null);
  return problem === undefined ? 'done.opened' : readProblem(parts, project.repoName, problem);
}

/** Remix: makes a copy of a project on Planet that is mine, opens it, and tracks it with credit to the
 * original. With `withHistory`, the copy keeps every saved version of the original. */
export function remixTask(parts: TaskParts, project: NamedProject, withHistory: boolean) {
  return withSession(parts, async ({ username, token }) => {
    const source = { repoName: project.repoName, withHistory };
    const answer = await remixProject(parts.server, source, token);
    if (!answer.isOk) return answer.problem;
    return openRemix(parts, project, { ...answer.value, account: username });
  });
}

// Opens a remix just made and tracks it, unless it was merged into the open project or not opened.
async function openRemix(
  { api, planet }: TaskParts,
  source: NamedProject,
  remix: Remixed & { account: string },
) {
  const title = `${REMIX_NAME_START}${source.title}`;
  const { problem, isReplaced } = await openAndWatch(api, () =>
    openSaveFile(api, remixedToSave(remix.save), title),
  );
  // The copy is mine either way, so it is in My projects even when nothing opened, or it merged.
  const tracks = problem === undefined && isReplaced ? api.program.read().id : null;
  const made = { repoName: remix.repoName, title, account: remix.account };
  const credit = { repoName: source.repoName, title: source.title };
  planet.remember((memory) => addMine(memory, newMine(made, tracks, credit)));
  if (tracks !== null) planet.markSaved(api.program.read());
  if (problem === 'done.notOpened') return 'done.remixNotOpened';
  if (problem !== undefined) return problem;
  return tracks === null ? 'done.remixKept' : 'done.remixOpened';
}

/** Reports a project as unkind or unsafe, with the reason given, and remembers it here. */
export async function reportTask(parts: TaskParts, project: NamedProject, reason: string) {
  const report = { repoName: project.repoName, description: reason.trim() };
  const answer = await reportProject(parts.server, report);
  if (!answer.isOk) return answer.problem;
  parts.planet.remember((memory) => ({
    ...memory,
    reported: [...memory.reported, project.repoName],
  }));
  return 'done.reported';
}

// A link to the file's bytes, pressed once, is how a page saves a file without asking where.
function saveDownload(zip: Blob, fileName: string): void {
  const address = URL.createObjectURL(zip);
  const link = document.createElement('a');
  link.href = address;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(address);
}

/** Downloads a project's repo as a zip file. */
export async function downloadTask(parts: TaskParts, project: NamedProject) {
  const { server, planet } = parts;
  const answer = await fetchZip(server, project.repoName, readToken(planet));
  if (!answer.isOk) return readProblem(parts, project.repoName, answer.problem);
  saveDownload(answer.value, `${project.repoName}.zip`);
  return 'done.downloaded';
}
