import { getGitHost } from '../lib/choose-git-host.ts';
import { UNNAMED_FORK } from './fork-repo.ts';
import { OFFER_FROM } from './pull-request-service.ts';
import { getDb, textOf } from '../lib/db.ts';
import type { GitHost, PullRequest } from '../lib/git-host.ts';
import { statusOf } from '../lib/http-error.ts';

// Many big saves in one answer would fill the server's memory.
const MOST_SAVE_CHARS = 10_000_000;

// The JSON text of the save on an offer's branch. A branch may have lost its save; the list still shows that offer.
async function readOffered(host: GitHost, repoName: string, branch: string): Promise<string> {
  try {
    return (await host.getFile(repoName, 'projectData.json', branch)).text;
  } catch (error) {
    // Too busy to read it now is no reason to leave the offer out.
    if (statusOf(error) === 503) throw error;
    return '';
  }
}

// Only one text is parsed: a save of loose parts takes many times its size in memory.
function parseSave(json: string): unknown {
  try {
    return json.startsWith('"') ? JSON.parse(json) : null;
  } catch {
    return null;
  }
}

// The name the remix's owner gave it, or '' while it has only the one it was made with.
function findRemixTitle(pr: PullRequest): string {
  const text = pr.body ?? '';
  if (!text.startsWith(OFFER_FROM)) return '';
  const row = getDb()
    .prepare('SELECT projectName FROM projects WHERE repoName = ?')
    .get(text.slice(OFFER_FROM.length));
  const name = row === undefined ? '' : textOf(row, 'projectName');
  return name.startsWith(UNNAMED_FORK) ? '' : name;
}

/** The open pull requests of a project repo, each with its remix's title and the save on its branch (null when it can't be read, or once the answer is very big). */
export async function getOpenPullRequestsWithProjectData(repoName: string) {
  const host = getGitHost();
  const offers: { pr: PullRequest; remixTitle: string; projectData: unknown }[] = [];
  let chars = 0;
  for (const pr of await host.listOpenPulls(repoName)) {
    const json = chars < MOST_SAVE_CHARS ? await readOffered(host, repoName, pr.head.ref) : '';
    chars += json.length;
    offers.push({ pr, remixTitle: findRemixTitle(pr), projectData: parseSave(json) });
  }
  return offers;
}
