import { isSafeName } from './local-github-paths.ts';

// A folder's name can't be longer than 255, and a taken name gets a random ending.
const MOST_REPO_NAME_CHARS = 100;
const NAME_FOR_THE_REST = 'project';

/** A name a repo may have, made from the words a caller sent. It never ends in `.git`: git and GitHub take
 * `song.git` and `song` for the same repo, so one maker's project would stand in another's place. */
export function repoNameFrom(words: string): string {
  const name = words
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .slice(0, MOST_REPO_NAME_CHARS)
    .replace(/(\.git)+$/i, '');
  return isSafeName(name) ? name : NAME_FOR_THE_REST;
}
