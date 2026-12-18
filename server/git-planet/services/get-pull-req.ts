import { getGitHost } from '../lib/choose-git-host.ts';
import { getRepoJson } from '../lib/repo-file.ts';

/** The open pull requests of a project repo, each with the projectData.json on its branch (null when it can't be read). */
export async function getOpenPullRequestsWithProjectData(repoName: string) {
  const host = getGitHost();
  const pullRequests = await host.listOpenPulls(repoName);
  return Promise.all(
    pullRequests.map(async (pr) => {
      // A branch may have lost its save or broken it; the list still shows that pull request.
      const projectData = await getRepoJson(host, repoName, 'projectData.json', pr.head.ref).catch(
        () => null,
      );
      return { pr, projectData };
    }),
  );
}
