import { getGitHost } from '../lib/choose-git-host.ts';
import { getDb } from '../lib/db.ts';

/** Counts a project's open offers again, for the list of its owner's projects. */
export async function countOffers(repoName: string): Promise<void> {
  const offers = (await getGitHost().listOpenPulls(repoName)).length;
  getDb()
    .prepare(
      'INSERT OR REPLACE INTO open_offers (repoName, offers) SELECT repoName, ? FROM projects WHERE repoName = ?',
    )
    .run(offers, repoName);
}
