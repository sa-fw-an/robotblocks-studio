import { getGitHost } from '../lib/choose-git-host.ts';
import { statusOf } from '../lib/http-error.ts';

const NOT_FOUND = 404;

// GitHub replaces a file only when told the sha of the one it replaces; a new file has none.
async function findThumbnailSha(repoName: string): Promise<string | undefined> {
  try {
    return (await getGitHost().getFile(repoName, 'thumbnail.png')).sha;
  } catch (error) {
    if (statusOf(error) === NOT_FOUND) return undefined;
    throw error;
  }
}

/** Writes thumbnail.png in a project repo from its base64, making it or replacing the one there. */
export async function updateThumbnailFile(repoName: string, base64: string): Promise<void> {
  const existingSha = await findThumbnailSha(repoName);
  await getGitHost().putFile(repoName, {
    path: 'thumbnail.png',
    message: 'Update thumbnail.png',
    base64,
    ...(existingSha === undefined ? {} : { sha: existingSha }),
  });
}
