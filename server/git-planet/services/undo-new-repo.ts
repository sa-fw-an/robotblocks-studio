import { rm } from 'node:fs/promises';
import { gitHostMode } from '../lib/choose-git-host.ts';
import { repoFolder } from '../lib/local-github-paths.ts';
import { noteSize } from '../lib/storage.ts';

/** Does the next step of making a project in `newRepo`, a repo this same call made. When the step fails, that repo goes
 * again: with no place in the lists, nobody could find or delete it. On the real GitHub it stays. */
export async function orUndoRepo<Result>(
  newRepo: string,
  step: () => Promise<Result> | Result,
): Promise<Result> {
  try {
    return await step();
  } catch (error) {
    if (gitHostMode() === 'local') {
      const folder = repoFolder(newRepo);
      await rm(folder, { recursive: true, force: true });
      noteSize(folder);
    }
    throw error;
  }
}
