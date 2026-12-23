import { getGitHost } from '../lib/choose-git-host.ts';
import type { GitHost, PullRequest } from '../lib/git-host.ts';

// Many big saves in one answer would fill the server's memory.
const MOST_SAVE_CHARS = 20_000_000;

// The JSON text of the save on an offer's branch. A branch may have lost its save; the list still shows that offer.
async function readOffered(host: GitHost, repoName: string, branch: string): Promise<string> {
  try {
    return (await host.getFile(repoName, 'projectData.json', branch)).text;
  } catch {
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

/** The open pull requests of a project repo, each with the save on its branch (null when it can't be read, or once the answer is very big). */
export async function getOpenPullRequestsWithProjectData(repoName: string) {
  const host = getGitHost();
  const offers: { pr: PullRequest; projectData: unknown }[] = [];
  let chars = 0;
  for (const pr of await host.listOpenPulls(repoName)) {
    const json = chars < MOST_SAVE_CHARS ? await readOffered(host, repoName, pr.head.ref) : '';
    chars += json.length;
    offers.push({ pr, projectData: parseSave(json) });
  }
  return offers;
}
