import { getDb, numberOf, textOf } from '../lib/db.ts';
import { hashKey } from '../lib/hash.ts';
import { makeToken } from '../lib/secret-codes.ts';

/** The account a call comes from, and the hash of the token it came with. */
export type SignedIn = { accountId: number; username: string; tokenHash: string };

const ONE_DAY_SECONDS = 24 * 60 * 60;
const SESSION_SECONDS = 30 * ONE_DAY_SECONDS;
// A session used in its last half lasts 30 days more, so only a browser nobody uses is signed out.
const RENEW_SECONDS = 15 * ONE_DAY_SECONDS;
// More browsers than anyone has. The oldest go, so the table stays small.
const MOST_SESSIONS = 20;

const nowSeconds = () => Math.floor(Date.now() / 1000);

/** Signs an account in on one more browser, and gives back the token to send with each call. */
export function startSession(accountId: number): string {
  const token = makeToken();
  const db = getDb();
  db.prepare('DELETE FROM account_sessions WHERE expiresAt <= ?').run(nowSeconds());
  db.prepare(
    `DELETE FROM account_sessions WHERE accountId = ? AND rowid NOT IN
      (SELECT rowid FROM account_sessions WHERE accountId = ? ORDER BY rowid DESC LIMIT ?)`,
  ).run(accountId, accountId, MOST_SESSIONS - 1);
  db.prepare('INSERT INTO account_sessions (tokenHash, accountId, expiresAt) VALUES (?, ?, ?)').run(
    hashKey(token),
    accountId,
    nowSeconds() + SESSION_SECONDS,
  );
  return token;
}

/** Who a token belongs to, or undefined when it is wrong or its time is over. */
export function findSession(token: string): SignedIn | undefined {
  const tokenHash = hashKey(token);
  const db = getDb();
  const row = db
    .prepare(
      `SELECT accountId, username, expiresAt FROM account_sessions
       JOIN accounts ON accounts.id = accountId WHERE tokenHash = ? AND expiresAt > ?`,
    )
    .get(tokenHash, nowSeconds());
  if (row === undefined) return undefined;
  if (numberOf(row, 'expiresAt') - nowSeconds() < RENEW_SECONDS) {
    db.prepare('UPDATE account_sessions SET expiresAt = ? WHERE tokenHash = ?').run(
      nowSeconds() + SESSION_SECONDS,
      tokenHash,
    );
  }
  return { accountId: numberOf(row, 'accountId'), username: textOf(row, 'username'), tokenHash };
}

/** Signs one browser out. */
export function endSession(tokenHash: string): void {
  getDb().prepare('DELETE FROM account_sessions WHERE tokenHash = ?').run(tokenHash);
}

/** Signs an account out everywhere. */
export function endAllSessions(accountId: number): void {
  getDb().prepare('DELETE FROM account_sessions WHERE accountId = ?').run(accountId);
}
