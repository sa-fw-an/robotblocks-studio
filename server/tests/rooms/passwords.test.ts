import { expect, test } from 'vitest';
import {
  callAs,
  join,
  makeClosedRoom,
  makeRoom,
  nextNamed,
  openStream,
  post,
  startRooms,
} from './room-server.ts';

const PASSWORD = 'blue drum';
const LOCKED = { access: 'password', password: PASSWORD };
const WRONG = { status: 403, body: { error: 'wrong-password' } };
const TOO_MANY = { status: 429, body: { error: 'too-many' } };

test('a room with a password lets in only those who know it', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, LOCKED);
  const url = `${address}/${ada.room}/join`;

  expect(await post(url, { name: 'Ben' })).toEqual({
    status: 403,
    body: { error: 'password-needed' },
  });
  expect(await post(url, { name: 'Ben', password: 'red drum' })).toEqual(WRONG);
  expect(await post(url, { name: 'Ben', password: PASSWORD })).toMatchObject({
    status: 200,
    body: { access: 'password' },
  });
});

test('an accented password is right however the computer writes the accent', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, { access: 'password', password: 'un caf\u00e9' });

  const joined = await post(`${address}/${ada.room}/join`, {
    name: 'Ben',
    password: 'un cafe\u0301',
  });

  expect(joined.status).toBe(200);
});

test.each([
  [{ access: 'password' }],
  [{ access: 'password', password: 'abcde' }],
  [{ access: 'password', password: 'x'.repeat(65) }],
  [{ access: 'password', password: 1234 }],
  [{ access: 'open', password: PASSWORD }],
  [{ access: 'ask', password: PASSWORD }],
  [{ password: PASSWORD }],
  [{ access: 'friends' }],
])('a room can not be made or changed with %j', async (entry) => {
  const address = await startRooms();
  const ada = await makeRoom(address);

  expect((await post(address, { name: 'Ada', project: '{}', ...entry })).status).toBe(400);
  expect((await callAs(address, ada, 'access', entry)).status).toBe(400);
});

test('after thirty wrong passwords, even many at once, the right one must wait too', async () => {
  const address = await startRooms({ TRUST_PROXY: 'yes' });
  const ada = await makeClosedRoom(address, LOCKED);
  const url = `${address}/${ada.room}/join`;
  const tries = Array.from({ length: 35 }, (_item, index) =>
    post(url, { name: 'Ben', password: `guess ${index}` }),
  );
  const statuses = (await Promise.all(tries)).map((answer) => answer.status);

  expect(statuses.filter((status) => status === 403)).toHaveLength(30);
  expect(await post(url, { name: 'Ben', password: PASSWORD })).toEqual(TOO_MANY);
  expect((await post(url, { name: 'Ben', password: PASSWORD }, '10.0.0.2')).status).toBe(200);
  expect((await post(url, { name: 'Ada', pass: ada.pass })).status).toBe(200);
});

test('a room takes only 100 wrong passwords a minute, from however many addresses', async () => {
  const address = await startRooms({ TRUST_PROXY: 'yes' });
  const ada = await makeClosedRoom(address, LOCKED);
  const url = `${address}/${ada.room}/join`;
  const ben = (await post(url, { name: 'Ben', password: PASSWORD })).body;
  const guesses = Array.from({ length: 100 }, (_item, index) =>
    post(url, { name: 'Mal', password: 'red drum' }, `10.0.1.${index}`),
  );
  for (const guess of await Promise.all(guesses)) expect(guess).toEqual(WRONG);

  expect(await post(url, { name: 'Mal', password: PASSWORD }, '10.0.2.1')).toEqual(TOO_MANY);
  expect((await post(url, { name: 'Ben', pass: ben.pass })).status).toBe(200);
});

test('right passwords do not count towards the limit', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, LOCKED);
  const url = `${address}/${ada.room}/join`;
  for (let count = 0; count < 32; count += 1) {
    const { body } = await post(url, { name: 'Ben', password: PASSWORD });
    const ben = { room: ada.room, member: String(body.member), key: String(body.key) };
    expect((await callAs(address, ben, 'leave')).status).toBe(200);
  }
});

test('nobody is ever sent the password', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, LOCKED);
  const stream = await openStream(address, ada);
  const changed = await callAs(address, ada, 'access', { ...LOCKED, password: 'red drum' });
  const { body } = await post(`${address}/${ada.room}/join`, { name: 'Ben', password: 'red drum' });

  await stream.next();
  const told = JSON.stringify([changed, body, await nextNamed(stream, 'members')]);
  expect(told).not.toContain('drum');
});

test('a pass brings its owner back without the password, and the host back as host', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, LOCKED);
  const url = `${address}/${ada.room}/join`;
  const ben = (await post(url, { name: 'Ben', password: PASSWORD })).body;
  await callAs(address, ada, 'leave');

  expect((await post(url, { name: 'Ben', pass: ben.pass })).body.pass).toBe(ben.pass);
  expect((await post(url, { name: 'Eve', pass: 'made up' })).body.error).toBe('password-needed');
  const back = (await post(url, { name: 'Ada', pass: ada.pass })).body;
  const adaAgain = { room: ada.room, member: String(back.member), key: String(back.key) };
  const { data } = await nextNamed(await openStream(address, adaAgain), 'members');
  expect(data.host).toBe(back.member);
});

test('a page that reloads is in the list once, even in a full room', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, { access: 'open' });
  for (let count = 0; count < 9; count += 1) await join(address, ada.room);

  const back = await post(`${address}/${ada.room}/join`, { name: 'Ada', pass: ada.pass });

  expect(back.status).toBe(200);
  const adaAgain = { room: ada.room, member: String(back.body.member), key: String(back.body.key) };
  const { data } = await nextNamed(await openStream(address, adaAgain), 'members');
  expect(data.members).toHaveLength(10);
  expect((await callAs(address, ada, 'leave')).status).toBe(403);
});
