import { getGitHost } from '../lib/choose-git-host.ts';

/** The commits of a project repo, newest first, as GitHub lists them. */
export function getCommitHistory(repoName: string): Promise<unknown[]> {
  return getGitHost().listCommits(repoName);
}
