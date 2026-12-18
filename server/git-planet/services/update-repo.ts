import { getGitHost } from '../lib/choose-git-host.ts';

/** Commits a new projectData.json to a project repo, with the commit message given. */
export async function updateProjectDataFile(
  repoName: string,
  newProjectData: unknown,
  commitMessage: string,
): Promise<void> {
  const host = getGitHost();
  // GitHub replaces a file only when told the sha of the version being replaced.
  const currentFile = await host.getFile(repoName, 'projectData.json');
  await host.putFile(repoName, {
    path: 'projectData.json',
    message: commitMessage,
    sha: currentFile.sha,
    base64: Buffer.from(JSON.stringify(newProjectData)).toString('base64'),
  });
}
