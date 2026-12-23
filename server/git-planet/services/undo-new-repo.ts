import { getGitHost } from '../lib/choose-git-host.ts';
import { logError } from '../lib/log-error.ts';

/** Does the next step of making a project in `newRepo`, a repo this same call made. When the step fails, that repo goes
 * again: with no place in the lists, nobody could find or delete it. */
export async function orUndoRepo<Result>(
  newRepo: string,
  step: () => Promise<Result> | Result,
): Promise<Result> {
  try {
    return await step();
  } catch (error) {
    try {
      await getGitHost().deleteRepo(newRepo);
    } catch (undoError) {
      // The caller needs to hear why the step failed. The log has the repo to delete by hand.
      logError(`left over repo ${newRepo}`, undoError);
    }
    throw error;
  }
}
