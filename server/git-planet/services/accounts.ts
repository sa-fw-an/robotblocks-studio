import { AccountProblem } from '../lib/account-problem.ts';
import { problemInPassword, problemInUsername } from '../lib/account-rules.ts';
import { getDb, numberOf, runInTransaction, textOf } from '../lib/db.ts';
import { isSameText } from '../lib/hash.ts';
import { hashPassword } from '../lib/password-hash.ts';
import { hashRecoveryCode, makeRecoveryCode } from '../lib/secret-codes.ts';
import { endAllSessions, startSession } from './sessions.ts';

function refuse(problem: string | undefined): void {
  if (problem === undefined) return;
  throw new AccountProblem(problem === 'username-taken' ? 409 : 400, problem);
}

const isTaken = (username: string) =>
  getDb().prepare('SELECT 1 FROM accounts WHERE username = ?').get(username) !== undefined;

/** Makes an account and signs it in. The recovery code is in this answer only: the server keeps its hash. */
export async function createAccount(username: string, password: string) {
  refuse(problemInUsername(username));
  refuse(problemInPassword(password, username));
  if (isTaken(username)) refuse('username-taken');
  const passwordHash = await hashPassword(password);
  const recoveryCode = makeRecoveryCode();
  // Someone else may have taken the name while the password was hashed: then nothing is added.
  const added = getDb()
    .prepare(
      'INSERT OR IGNORE INTO accounts (username, passwordHash, recoveryHash) VALUES (?, ?, ?)',
    )
    .run(username, passwordHash, hashRecoveryCode(recoveryCode));
  if (added.changes === 0) refuse('username-taken');
  return { username, token: startSession(Number(added.lastInsertRowid)), recoveryCode };
}

/** Gives an account a new password and signs it out everywhere but here, with a new token. */
export async function changePassword(accountId: number, username: string, password: string) {
  refuse(problemInPassword(password, username));
  const passwordHash = await hashPassword(password);
  const token = runInTransaction(getDb(), () => {
    getDb()
      .prepare('UPDATE accounts SET passwordHash = ? WHERE id = ?')
      .run(passwordHash, accountId);
    endAllSessions(accountId);
    return startSession(accountId);
  });
  return { username, token };
}

/** Gives an account a new password for its recovery code. The code works once: the answer has the next one. */
export async function recoverAccount(username: string, typedCode: string, password: string) {
  const typedHash = hashRecoveryCode(typedCode);
  const row = getDb()
    .prepare('SELECT id, recoveryHash FROM accounts WHERE username = ?')
    .get(username);
  // An unknown name gets the same words as a wrong code.
  if (row === undefined || !isSameText(typedHash, textOf(row, 'recoveryHash'))) {
    throw new AccountProblem(403, 'wrong-name-or-code');
  }
  refuse(problemInPassword(password, username));
  const passwordHash = await hashPassword(password);
  const recoveryCode = makeRecoveryCode();
  const accountId = numberOf(row, 'id');
  const token = runInTransaction(getDb(), () => {
    const changed = getDb()
      .prepare(
        'UPDATE accounts SET passwordHash = ?, recoveryHash = ? WHERE id = ? AND recoveryHash = ?',
      )
      .run(passwordHash, hashRecoveryCode(recoveryCode), accountId, typedHash);
    // The same code sent twice at once: only the first may use it.
    if (changed.changes === 0) throw new AccountProblem(403, 'wrong-name-or-code');
    endAllSessions(accountId);
    return startSession(accountId);
  });
  return { username, token, recoveryCode };
}
