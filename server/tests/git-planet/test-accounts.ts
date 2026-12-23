import { getDb, numberOf } from '../../git-planet/lib/db.ts';
import { NO_PASSWORD } from '../../git-planet/lib/password-hash.ts';
import { startSession } from '../../git-planet/services/sessions.ts';

/** Signs `username` in without a password, which would take a moment, and gives the header its calls need. */
export function signedInAs(username: string): Record<string, string> {
  const db = getDb();
  db.prepare(
    "INSERT OR IGNORE INTO accounts (username, passwordHash, recoveryHash) VALUES (?, ?, '')",
  ).run(username, NO_PASSWORD);
  const row = db.prepare('SELECT id FROM accounts WHERE username = ?').get(username) ?? {};
  return { authorization: `Bearer ${startSession(numberOf(row, 'id'))}` };
}
