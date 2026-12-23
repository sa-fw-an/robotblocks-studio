import { getGitHost } from '../lib/choose-git-host.ts';
import type { PullRequest } from '../lib/git-host.ts';
import { getRepoJson } from '../lib/repo-file.ts';

// Many big saves in one answer would fill the server's memory.
const MOST_SAVE_CHARS = 20_000_000;

/** The open pull requests of a project repo, each with the projectData.json on its branch (null when it can't be read, or once the answer is very big). */
export async function getOpenPullRequestsWithProjectData(repoName: string) {
  const host = getGitHost();
  const pullRequests = await host.listOpenPulls(repoName);
  const offers: { pr: PullRequest; projectData: unknown }[] = [];
  let chars = 0;
  for (const pr of pullRequests) {
    // A branch may have lost its save or broken it; the list still shows that pull request.
    const projectData =
      chars < MOST_SAVE_CHARS
        ? await getRepoJson(host, repoName, 'projectData.json', pr.head.ref).catch(() => null)
        : null;
    chars += typeof projectData === 'string' ? projectData.length : 0;
    offers.push({ pr, projectData });
  }
  return offers;
}
