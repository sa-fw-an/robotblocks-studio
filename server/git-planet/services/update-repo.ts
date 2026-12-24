import { getGitHost } from '../lib/choose-git-host.ts';

// All but line breaks. The list of versions is split by two of these, and git takes no message with a zero in it.
const CONTROL_CHARACTERS = /[^\P{Cc}\n]/gu;

/** Commits a new projectData.json to a project repo, with the commit message given. Gives back the commit's sha. */
export async function updateProjectDataFile(
  repoName: string,
  newProjectData: string,
  commitMessage: string,
): Promise<string> {
  const host = getGitHost();
  // GitHub replaces a file only when told the sha of the version being replaced.
  const sha = await host.getFileSha(repoName, 'projectData.json');
  return host.putFile(repoName, {
    path: 'projectData.json',
    message: commitMessage.replace(CONTROL_CHARACTERS, ' '),
    sha,
    base64: Buffer.from(JSON.stringify(newProjectData)).toString('base64'),
  });
}
