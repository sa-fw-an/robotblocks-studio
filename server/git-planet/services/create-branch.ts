import { getGitHost } from '../lib/choose-git-host.ts';

/** Makes a new branch in a project repo, starting at the newest commit of `branchedFrom`. */
export async function createBranch(repoName: string, branchName: string, branchedFrom: string) {
  const host = getGitHost();
  const sha = await host.getBranchSha(repoName, branchedFrom);
  const newBranch = await host.createBranch(repoName, branchName, sha);
  return {
    branchName: newBranch.ref.replace('refs/heads/', ''),
    sha: newBranch.object.sha,
    url: newBranch.url,
  };
}
