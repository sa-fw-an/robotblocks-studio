import type * as Crypto from 'node:crypto';
import { beforeEach, expect, test, vi } from 'vitest';
import {
  callAs,
  join,
  makeClosedRoom,
  nextNamed,
  openStream,
  post,
  startRooms,
  stopClock,
} from './room-server.ts';

// Holds each finished hash back while `isHeld`, so a test can change the room in the middle of one.
const hashing = vi.hoisted(() => ({ isHeld: false, held: [] as (() => void)[] }));

vi.mock('node:crypto', async (importOriginal) => {
  const crypto = await importOriginal<typeof Crypto>();
  type Done = (error: Error | null, hash: Buffer) => void;
  const scrypt = (password: string, salt: Buffer, length: number, done: Done) => {
    crypto.scrypt(password, salt, length, (error, hash) => {
      if (hashing.isHeld)
        hashing.held.push(() => {
          done(error, hash);
        });
      else done(error, hash);
    });
  };
  return { ...crypto, scrypt };
});

// Hashing takes its time when the computer is busy.
const SLOW = { timeout: 20_000 };
const PASSWORD = 'blue drum';
const LOCKED = { access: 'password', password: PASSWORD };

beforeEach(() => {
  hashing.isHeld = false;
  hashing.held = [];
});

/** Starts a call that hashes, runs `meanwhile` in the middle of it, and gives back its answer. */
async function during<Answer>(start: () => Promise<Answer>, meanwhile: () => Promise<unknown>) {
  hashing.isHeld = true;
  const answer = start();
  await vi.waitFor(() => {
    expect(hashing.held).toHaveLength(1);
  }, SLOW);
  hashing.isHeld = false;
  await meanwhile();
  for (const finish of hashing.held.splice(0)) finish();
  return answer;
}

test('a room that ends while a password is checked is gone for the one who joins', async () => {
  stopClock();
  const address = await startRooms();
  const ada = await makeClosedRoom(address, LOCKED);
  await callAs(address, ada, 'leave');

  const answer = await during(
    () => post(`${address}/${ada.room}/join`, { name: 'Ben', password: PASSWORD }),
    () => Promise.resolve(vi.advanceTimersByTime(600_000)),
  );

  expect(answer).toEqual({ status: 404, body: { error: 'no-room' } });
});

test('a room that fills while a password is checked is full', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, { access: 'open' });
  for (let count = 0; count < 8; count += 1) await join(address, ada.room);
  await callAs(address, ada, 'access', LOCKED);
  const url = `${address}/${ada.room}/join`;

  const answer = await during(
    () => post(url, { name: 'Ben', password: PASSWORD }),
    () => post(url, { name: 'Cy', password: PASSWORD }),
  );

  expect(answer).toEqual({ status: 409, body: { error: 'room-full' } });
});

test('a password changed while it is checked no longer opens the room', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, LOCKED);

  const answer = await during(
    () => post(`${address}/${ada.room}/join`, { name: 'Ben', password: PASSWORD }),
    () => callAs(address, ada, 'access', { access: 'password', password: 'red drum' }),
  );

  expect(answer).toEqual({ status: 403, body: { error: 'wrong-password' } });
});

test('of two changes the later one stands, even when the first takes longer', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, { access: 'open' });

  await during(
    () => callAs(address, ada, 'access', LOCKED),
    () => callAs(address, ada, 'access', { access: 'ask' }),
  );

  const { data } = await nextNamed(await openStream(address, ada), 'members');
  expect(data.access).toBe('ask');
});

test('a host who is no longer host when the hash is done changes nothing', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, { access: 'open' });
  const { me: ben } = await join(address, ada.room);

  const answer = await during(
    () => callAs(address, ada, 'access', LOCKED),
    () => callAs(address, ada, 'leave'),
  );

  expect(answer.body).toEqual({ error: 'not-host' });
  const { data } = await nextNamed(await openStream(address, ben), 'members');
  expect(data.access).toBe('open');
});

test('someone who hangs up while their password is checked takes no place in the room', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, LOCKED);
  const hangUp = new AbortController();
  const joinCall = () =>
    fetch(`${address}/${ada.room}/join`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Ben', password: PASSWORD }),
      signal: hangUp.signal,
    }).catch(() => 'hung up');

  await during(joinCall, async () => {
    hangUp.abort();
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

  const { data } = await nextNamed(await openStream(address, ada), 'members');
  expect(data.members).toHaveLength(1);
});

test('while 100 passwords are being hashed, no more are taken', async () => {
  const address = await startRooms({ TRUST_PROXY: 'yes' });
  const ada = await makeClosedRoom(address, LOCKED);
  const bob = await makeClosedRoom(address, LOCKED);
  const joinFrom = (caller: string, room = ada.room) =>
    post(`${address}/${room}/join`, { name: 'Ben', password: 'red drum' }, caller);
  hashing.isHeld = true;
  // Each from its own address and in two rooms, past both limits on wrong passwords.
  const joins = Array.from({ length: 100 }, (_item, index) =>
    joinFrom(`10.0.1.${index}`, index % 2 === 0 ? ada.room : bob.room),
  );
  await vi.waitFor(() => {
    expect(hashing.held).toHaveLength(100);
  }, SLOW);
  hashing.isHeld = false;

  const full = { status: 503, body: { error: 'server-full' } };
  expect(await joinFrom('10.0.0.2')).toEqual(full);
  expect(await callAs(address, ada, 'access', LOCKED)).toEqual(full);
  for (const finish of hashing.held.splice(0)) finish();
  await Promise.all(joins);
  expect((await joinFrom('10.0.0.2')).status).toBe(403);
}, 60_000);
