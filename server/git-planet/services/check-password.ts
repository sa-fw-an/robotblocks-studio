import { AccountProblem } from '../lib/account-problem.ts';
import { getDb, numberOf, textOf } from '../lib/db.ts';
import { makeGrowingWait, makeTryBudget } from '../lib/guess-limits.ts';
import { NO_PASSWORD, isRightPassword } from '../lib/password-hash.ts';

/** Someone trying a password: from where, for which name. */
type PasswordTry = { caller: string; username: string; password: string };
/** Gives back the account's id when the password is right, and throws when it is wrong or tried too often. */
export type CheckPassword = (attempt: PasswordTry) => Promise<number>;

// Seconds to wait after each wrong password from one caller for one name.
const WAITS = [0, 1, 2, 4, 8, 16, 30, 60, 180, 300];
// For one name from everywhere. Only many callers together reach it, and it ends soon after they stop. A recovery
// code and the browsers signed in already work all the while, so nobody can lock an owner out.
const MOST_TRIES = 50;
const TRIES_WINDOW_MS = 10 * 60 * 1000;

function findAccount(username: string) {
  const row = getDb()
    .prepare('SELECT id, passwordHash FROM accounts WHERE username = ?')
    .get(username);
  if (row === undefined) return undefined;
  return { id: numberOf(row, 'id'), passwordHash: textOf(row, 'passwordHash') };
}

/** Makes the one check every password goes through. It keeps count of the tries. */
export function makePasswordCheck(now: () => number = Date.now): CheckPassword {
  const byCaller = makeGrowingWait(WAITS, now);
  const byName = makeTryBudget(MOST_TRIES, TRIES_WINDOW_MS, now);
  return async ({ caller, username, password }) => {
    const callerKey = `${caller} ${username}`;
    // Both limits work the same for a name nobody has, so they don't tell which names are real.
    if (!byCaller.mayTry(callerKey) || !byName.mayTry(username)) {
      throw new AccountProblem(429, 'too-many-tries');
    }
    const account = findAccount(username);
    const isRight = await isRightPassword(password, account?.passwordHash ?? NO_PASSWORD);
    // Checking takes a moment, and the password may have changed in it.
    const isStillSo = findAccount(username)?.passwordHash === account?.passwordHash;
    if (account === undefined || !isRight || !isStillSo) {
      throw new AccountProblem(403, 'wrong-name-or-password');
    }
    byCaller.reset(callerKey);
    byName.reset(username);
    return account.id;
  };
}
