import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, vi } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';

// Test files that share a process share its database too, so a project from the last file would keep its name taken.
function emptyDatabase(): void {
  const db = getDb();
  // Only a database in memory has no location: a real one is never emptied.
  if (db.location() !== null) throw new Error('Another test file opened a real database');
  db.exec('DELETE FROM projects; DELETE FROM accounts; DELETE FROM deleted_names;');
}

/** Shares a project, so not only its owner may read it. */
export function shareOnPlanet(repoName: string): void {
  getDb().prepare('UPDATE projects SET visible = 1 WHERE repoName = ?').run(repoName);
}

/** Points the local stand-in for GitHub at a new temporary folder, removed after the test file, and empties the database. */
export function useTemporaryLocalGithub(): string {
  vi.stubEnv('SQLITE_PATH', ':memory:');
  const folder = mkdtempSync(join(tmpdir(), 'planet-local-github-'));
  vi.stubEnv('LOCAL_GITHUB_DIR', folder);
  beforeAll(emptyDatabase);
  afterAll(() => {
    rmSync(folder, { recursive: true, force: true });
  });
  return folder;
}
