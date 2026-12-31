import { expect, test, vi } from 'vitest';
import {
  problemInPassword,
  problemInUsername,
  toUsername,
} from '../../git-planet/lib/account-rules.ts';
import { getDb } from '../../git-planet/lib/db.ts';
import { makeGrowingWait, makeTryBudget } from '../../git-planet/lib/guess-limits.ts';
import { NO_PASSWORD, hashPassword, isRightPassword } from '../../git-planet/lib/password-hash.ts';
import { hashRecoveryCode, makeRecoveryCode } from '../../git-planet/lib/secret-codes.ts';
import { makePasswordCheck } from '../../git-planet/services/check-password.ts';
import { findSession, startSession } from '../../git-planet/services/sessions.ts';
import { signedInAs } from './test-accounts.ts';

vi.stubEnv('SQLITE_PATH', ':memory:');

test('a username has 3 to 20 plain letters, and is not one that looks like whoever runs Planet', () => {
  expect(problemInUsername(toUsername('  Ana-2_x '))).toBeUndefined();
  for (const name of ['ab', 'a'.repeat(21), 'ana b', 'añu', '-ana', 'ana\n', '../ana', '']) {
    expect(problemInUsername(name), name).toBe('bad-username');
  }
  expect(problemInUsername(toUsername('Admin'))).toBe('username-taken');
});

test('a password may be any words, but not short, very long or easy to guess', () => {
  expect(problemInPassword('नमस्ते मेरे दोस्त', 'ana')).toBeUndefined();
  expect(problemInPassword('1234567', 'ana')).toBe('short-password');
  expect(problemInPassword('ab'.repeat(101), 'ana')).toBe('long-password');
  for (const easy of ['Password1', 'qwertyuiop', '1234567890', 'zzzzzzzzzz', 'Ana-Rivers']) {
    expect(problemInPassword(easy, 'ana-rivers'), easy).toBe('easy-password');
  }
});

test('the same password is kept as another text each time, never as itself', async () => {
  const [first, second] = await Promise.all([hashPassword('two frogs'), hashPassword('two frogs')]);

  expect(first).not.toBe(second);
  expect(first).toMatch(/^scrypt\$32768\$8\$3\$/);
  expect(first).not.toContain('two frogs');
  expect(await isRightPassword('two frogs', first)).toBe(true);
  expect(await isRightPassword('two frogs ', first)).toBe(false);
  expect(await isRightPassword('', NO_PASSWORD)).toBe(false);
});

test('a password typed with an accent as one letter or two is the same password', async () => {
  const stored = await hashPassword('caf\u00e9 au lait');

  expect(await isRightPassword('cafe\u0301 au lait', stored)).toBe(true);
});

test('a password that is changed while it is being checked is no longer right', async () => {
  signedInAs('ivy');
  const keep = (hash: string) =>
    getDb().prepare("UPDATE accounts SET passwordHash = ? WHERE username = 'ivy'").run(hash);
  keep(await hashPassword('two frogs'));

  const checking = makePasswordCheck()({ caller: '::1', username: 'ivy', password: 'two frogs' });
  keep(NO_PASSWORD);

  await expect(checking).rejects.toThrow('wrong-name-or-password');
});

test('a recovery code works however its dashes and capitals are typed', () => {
  const code = makeRecoveryCode();

  expect(code).toMatch(/^([a-z2-9]{4}-){5}[a-z2-9]{4}$/);
  const typed = ` ${code.toUpperCase().replaceAll('-', ' ')} `;
  expect(hashRecoveryCode(typed)).toBe(hashRecoveryCode(code));
  expect(makeRecoveryCode()).not.toBe(code);
});

test('each wrong try makes the next wait longer, for that key only, until one is right', () => {
  let time = 0;
  const limit = makeGrowingWait([0, 1, 4], () => time);

  expect([limit.mayTry('ana'), limit.mayTry('ana')]).toEqual([true, true]);
  expect(limit.mayTry('ana')).toBe(false);
  expect(limit.mayTry('ben')).toBe(true);
  time += 1000;
  expect(limit.mayTry('ana')).toBe(true);
  time += 3999;
  expect(limit.mayTry('ana')).toBe(false);
  limit.reset('ana');
  expect(limit.mayTry('ana')).toBe(true);
});

test('a try budget is full again once its time is over', () => {
  let time = 0;
  const limit = makeTryBudget(2, 1000, () => time);

  expect([1, 2, 3].map(() => limit.mayTry('ana'))).toEqual([true, true, false]);
  time = 1000;
  expect(limit.mayTry('ana')).toBe(true);
});

const tokenIn = (headers: Record<string, string>) =>
  (headers.authorization ?? '').replace('Bearer ', '');

test('a session ends after 30 days unused, and a used one goes on', () => {
  const days = (count: number) => vi.setSystemTime(Date.UTC(2026, 0, 1 + count));
  vi.useFakeTimers({ toFake: ['Date'] });
  days(0);
  const used = tokenIn(signedInAs('ana'));
  const unused = tokenIn(signedInAs('ana'));

  days(20);
  findSession(used);
  days(31);

  expect(findSession(used)).toBeDefined();
  expect(findSession(unused)).toBeUndefined();
  vi.useRealTimers();
});

test('an account is signed in on at most 20 browsers, the newest ones', () => {
  const first = tokenIn(signedInAs('ben'));
  const accountId = findSession(first)?.accountId ?? 0;

  const later = Array.from({ length: 20 }, () => startSession(accountId));

  expect(findSession(first)).toBeUndefined();
  expect(later.every((token) => findSession(token) !== undefined)).toBe(true);
});
