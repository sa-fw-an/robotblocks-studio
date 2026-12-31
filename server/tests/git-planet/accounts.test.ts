import { request } from 'node:http';
import { expect, test, vi } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';
import { fieldOf } from '../../json.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { startPlanet } from './planet-server.ts';

useTemporaryLocalGithub();
const PASSWORD = 'two frogs jump';

type Call = { token?: string; caller?: string };

// Calls an account route the way a browser does, from any address, with a token or without.
async function post(address: string, path: string, body: object, { token, caller }: Call = {}) {
  const response = await fetch(`${address}/account${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': caller ?? '10.0.0.1',
      ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
  });
  const answer: unknown = await response.json();
  const text = (name: string) => String(fieldOf(answer, name));
  return { status: response.status, headers: response.headers, body: answer, text };
}

async function whoIs(address: string, token: string) {
  const headers = { authorization: `Bearer ${token}` };
  return (await fetch(`${address}/account/me`, { headers })).status;
}

async function startWith(username: string) {
  const address = await startPlanet({ TRUST_PROXY: 'yes' });
  const made = await post(address, '/signUp', { username, password: PASSWORD });
  return { address, token: made.text('token'), code: made.text('recoveryCode'), made };
}

test('sign up, sign out and sign in again', async () => {
  const { address, token, made } = await startWith('Ana');

  expect(made.body).toMatchObject({ username: 'ana' });
  expect(made.headers.get('cache-control')).toBe('no-store');
  expect(await whoIs(address, token)).toBe(200);
  expect((await post(address, '/signOut', {}, { token })).status).toBe(200);
  expect(await whoIs(address, token)).toBe(401);
  const again = await post(address, '/signIn', { username: 'ANA', password: PASSWORD });
  expect(await whoIs(address, again.text('token'))).toBe(200);
});

// Says a body is coming and never sends it, and gives back the status.
function signOutWithoutBody(address: string): Promise<number | undefined> {
  return new Promise((resolve, reject) => {
    const headers = { 'content-type': 'application/json', 'content-length': 100 };
    const call = request(`${address}/account/signOut`, { method: 'POST', headers }, (answer) => {
      resolve(answer.statusCode);
      call.destroy();
    });
    call.on('error', reject);
    call.write('{');
  });
}

test('a sign-out is answered before its body, so slow ones cannot take every place', async () => {
  const address = await startPlanet();

  expect(await signOutWithoutBody(address)).toBe(401);
});

test('the database keeps no password, token or recovery code as it is', async () => {
  const { token, code } = await startWith('secretive');

  const kept = ['accounts', 'account_sessions'].map((table) =>
    getDb().prepare(`SELECT * FROM ${table}`).all(),
  );

  const text = JSON.stringify(kept);
  for (const secret of [PASSWORD, token, code]) expect(text).not.toContain(secret);
});

test('a name is taken whatever its capitals are, and by one of two who ask at once', async () => {
  const { address } = await startWith('carla');
  const signUp = (username: string) => post(address, '/signUp', { username, password: PASSWORD });

  expect((await signUp('CARLA')).status).toBe(409);
  const both = await Promise.all([signUp('dora'), signUp('Dora')]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
});

test('an unknown name and a wrong password get the same answer, and both cost a password check', async () => {
  const { address } = await startWith('erik');
  // The shortest of three, each from someone else: one stall of a busy computer says nothing.
  const wrong = async (username: string) => {
    const times: number[] = [];
    let answer = {};
    for (const caller of ['10.0.2.1', '10.0.2.2', '10.0.2.3']) {
      const start = performance.now();
      const attempt = { username, password: 'not this one' };
      const { status, body } = await post(address, '/signIn', attempt, { caller });
      times.push(performance.now() - start);
      answer = { status, body };
    }
    return { answer, took: Math.min(...times) };
  };

  const known = await wrong('erik');
  const unknown = await wrong('nobody-here');

  expect(unknown.answer).toEqual(known.answer);
  expect(known.answer).toEqual({ status: 403, body: { error: 'wrong-name-or-password' } });
  // Without a check for unknown names this would be a hundredth of the time.
  expect(unknown.took).toBeGreaterThan(known.took / 4);
});

test('one caller guessing must wait, and the owner still gets in from somewhere else', async () => {
  const { address } = await startWith('fatima');
  const signIn = (password: string, caller: string) =>
    post(address, '/signIn', { username: 'fatima', password }, { caller });

  const guesses = [];
  for (let count = 0; count < 5; count += 1) {
    guesses.push((await signIn(`guess ${count} x`, '10.0.0.66')).status);
  }

  expect(guesses.slice(0, 2)).toEqual([403, 403]);
  expect(guesses).toContain(429);
  expect((await signIn(PASSWORD, '10.0.0.7')).status).toBe(200);
});

// A stored password says how hard it is to check, so an easy one makes many wrong guesses quick.
function storeEasyPassword(username: string): void {
  const easy = ['scrypt', 2, 1, 1, 'c2FsdA==', Buffer.alloc(64).toString('base64')].join('$');
  getDb().prepare('UPDATE accounts SET passwordHash = ? WHERE username = ?').run(easy, username);
}

test('guesses from everywhere stop at a limit, and the recovery code still opens the account', async () => {
  const { address, code, token } = await startWith('goran');
  storeEasyPassword('goran');
  const guess = (count: number) =>
    post(
      address,
      '/signIn',
      { username: 'goran', password: 'wrong guess' },
      { caller: `10.1.0.${count}` },
    );

  const statuses = [];
  for (let count = 0; count < 51; count += 1) statuses.push((await guess(count)).status);

  expect(statuses.filter((status) => status === 403)).toHaveLength(50);
  expect(statuses.at(-1)).toBe(429);
  expect(await whoIs(address, token)).toBe(200);
  const recovered = await post(address, '/recover', {
    username: 'goran',
    recoveryCode: code,
    newPassword: 'three frogs jump',
  });
  expect(recovered.status).toBe(200);
});

test('a new password ends every other session, and needs the old one', async () => {
  const { address, token } = await startWith('hana');
  const other = await post(address, '/signIn', { username: 'hana', password: PASSWORD });
  const change = (password: string) =>
    post(address, '/changePassword', { password, newPassword: 'four frogs jump' }, { token });

  expect((await change('not my password')).status).toBe(403);
  expect(await whoIs(address, other.text('token'))).toBe(200);
  const changed = await change(PASSWORD);

  expect(await whoIs(address, changed.text('token'))).toBe(200);
  expect(await whoIs(address, token)).toBe(401);
  expect(await whoIs(address, other.text('token'))).toBe(401);
});

test('a new password may not be easy to guess, whether it is changed or recovered', async () => {
  const { address, token, code } = await startWith('petra');
  const easy = { username: 'petra', newPassword: 'password1' };

  const changed = await post(
    address,
    '/changePassword',
    { ...easy, password: PASSWORD },
    { token },
  );
  const recovered = await post(address, '/recover', { ...easy, recoveryCode: code });

  for (const { status, body } of [changed, recovered]) {
    expect({ status, body }).toEqual({ status: 400, body: { error: 'easy-password' } });
  }
});

test('deleting my account needs my password, and ends no one else’s', async () => {
  const { address, token } = await startWith('mira');
  const other = await post(address, '/signUp', { username: 'nils', password: PASSWORD });

  expect((await post(address, '/delete', { password: 'not mine' }, { token })).status).toBe(403);
  expect(await whoIs(address, token)).toBe(200);
  const deleted = await post(address, '/delete', { password: PASSWORD }, { token });

  expect(deleted.body).toEqual({ success: true });
  expect(await whoIs(address, token)).toBe(401);
  expect(await whoIs(address, other.text('token'))).toBe(200);
  const again = await post(address, '/signIn', { username: 'mira', password: PASSWORD });
  expect(again.status).toBe(403);
});

test('a recovery code works once, ends every session and gives the next code', async () => {
  const { address, token, code } = await startWith('ivan');
  const recover = (recoveryCode: string) =>
    post(address, '/recover', { username: 'ivan', recoveryCode, newPassword: 'five frogs jump' });

  expect((await recover('aaaa-aaaa-aaaa-aaaa-aaaa-aaaa')).body).toEqual({
    error: 'wrong-name-or-code',
  });
  const both = await Promise.all([recover(code), recover(code)]);

  expect(both.map(({ status }) => status).sort()).toEqual([200, 403]);
  expect(await whoIs(address, token)).toBe(401);
  const next = both.find(({ status }) => status === 200)?.text('recoveryCode') ?? '';
  expect(next).not.toBe(code);
  expect((await recover(next)).status).toBe(200);
});

test('a wrong recovery code and an unknown name get the same answer', async () => {
  const { address } = await startWith('jun');
  const recover = async (username: string) => {
    const body = { username, recoveryCode: 'wrong', newPassword: 'six frogs jump' };
    const { status, body: answer } = await post(address, '/recover', body);
    return { status, answer };
  };

  expect(await recover('jun')).toEqual(await recover('nobody-here'));
});

test('odd bodies and tokens are refused, never a server error', async () => {
  const { address } = await startWith('kofi');
  const odd = [null, [], {}, { username: ['kofi'], password: { length: 9 } }, { username: 'kofi' }];

  for (const body of odd) {
    expect((await post(address, '/signUp', body ?? [])).status).toBe(400);
    expect((await post(address, '/recover', body ?? [])).status).toBe(403);
  }
  const huge = { username: 'kofi', password: 'x'.repeat(6000) };
  expect((await post(address, '/signIn', huge)).status).toBe(413);
  for (const token of ['', 'x', "' OR 1=1 --", 'a'.repeat(43), 'a'.repeat(9000)]) {
    expect(await whoIs(address, token)).toBe(401);
  }
});

test('one caller makes only so many accounts in an hour', async () => {
  const address = await startPlanet({ TRUST_PROXY: 'yes' });
  const statuses = [];
  // Refused for its name each time, so no password is hashed; it still counts.
  for (let count = 0; count < 121; count += 1) {
    statuses.push((await post(address, '/signUp', { username: '!', password: PASSWORD })).status);
  }

  expect(statuses.slice(0, 120).every((status) => status === 400)).toBe(true);
  expect(statuses.at(-1)).toBe(429);
});

test('a page that is not allowed cannot make a browser sign in or out', async () => {
  const address = await startPlanet();

  const { status } = await fetch(`${address}/account/signIn`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://other.test' },
    body: '{}',
  });

  expect(status).toBe(403);
});

test('nothing a person types reaches the log', async () => {
  const log = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  const { address, token, code } = await startWith('lena');
  await post(address, '/signIn', { username: 'lena', password: 'my wrong secret' });
  await post(address, '/changePassword', { password: 'my wrong secret' }, { token });

  const written = log.mock.calls.map(([line]) => String(line)).join('');
  log.mockRestore();

  for (const secret of [PASSWORD, 'my wrong secret', token, code]) {
    expect(written).not.toContain(secret);
  }
});
