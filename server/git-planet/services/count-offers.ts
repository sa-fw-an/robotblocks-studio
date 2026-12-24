import { getGitHost } from '../lib/choose-git-host.ts';
import { getDb } from '../lib/db.ts';

/** Notes how many open offers a project has, for the list of its owner's projects. */
export function noteOffers(repoName: string, offers: number): void {
  getDb()
    .prepare(
      'INSERT OR REPLACE INTO open_offers (repoName, offers) SELECT repoName, ? FROM projects WHERE repoName = ?',
    )
    .run(offers, repoName);
}

/** Counts a project's open offers again. */
export async function countOffers(repoName: string): Promise<void> {
  noteOffers(repoName, (await getGitHost().listOpenPulls(repoName)).length);
}
