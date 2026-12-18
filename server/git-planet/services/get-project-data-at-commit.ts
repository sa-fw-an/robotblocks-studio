import { getGitHost } from '../lib/choose-git-host.ts';
import { getRepoJson } from '../lib/repo-file.ts';

/** A project's projectData.json as it was at one commit. */
export async function getProjectDataAtCommit(repoName: string, commitSha: string) {
  const projectData = await getRepoJson(getGitHost(), repoName, 'projectData.json', commitSha);
  return { success: true, projectData, sha: commitSha };
}
