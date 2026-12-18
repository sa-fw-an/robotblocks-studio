import { getGitHost } from '../lib/choose-git-host.ts';
import { statusOf } from '../lib/http-error.ts';

const IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=\n]+)$/;
const NOT_FOUND = 404;

/** True for a picture sent as a data URL, like `data:image/png;base64,iVBO...`. */
export function isImageDataUrl(value: unknown): value is string {
  return typeof value === 'string' && IMAGE_DATA_URL.test(value);
}

// GitHub replaces a file only when told the sha of the one it replaces; a new file has none.
async function findThumbnailSha(repoName: string): Promise<string | undefined> {
  try {
    return (await getGitHost().getFile(repoName, 'thumbnail.png')).sha;
  } catch (error) {
    if (statusOf(error) === NOT_FOUND) return undefined;
    throw error;
  }
}

/** Writes thumbnail.png in a project repo, making it or replacing the one there. */
export async function updateThumbnailFile(
  repoName: string,
  thumbnailDataUrl: string,
): Promise<void> {
  const base64 = IMAGE_DATA_URL.exec(thumbnailDataUrl)?.[2];
  if (base64 === undefined) throw new Error(`Invalid thumbnail data URL for repo: ${repoName}`);
  const existingSha = await findThumbnailSha(repoName);
  await getGitHost().putFile(repoName, {
    path: 'thumbnail.png',
    message: 'Update thumbnail.png',
    base64: base64.replace(/\n/g, ''),
    ...(existingSha === undefined ? {} : { sha: existingSha }),
  });
}
