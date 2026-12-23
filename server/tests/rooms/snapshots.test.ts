import { expect, test } from 'vitest';
import type { Me } from './room-server.ts';
import {
  callAs,
  join,
  makeRoom,
  nextNamed,
  openStream,
  post,
  sendSteps,
  startRooms,
} from './room-server.ts';

const MEGABYTE = 1024 * 1024;

// One call with steps of about 1 MB each.
function sendBigSteps(address: string, me: Me, after: number, count: number) {
  const steps = Array.from({ length: count }, (_item, index) => ({
    id: `big ${after + index}`,
    step: { text: 'x'.repeat(MEGABYTE - 100) },
  }));
  return callAs(address, me, 'steps', { after, steps });
}

test('a new member gets the newest snapshot, and their stream brings the steps after it', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address, '{"old":1}');
  await sendSteps(address, ada, 0, ['a', 'b', 'c']);
  await callAs(address, ada, 'snapshot', { seq: 2, project: '{"new":1}' });

  const { body, me } = await join(address, ada.room, ' Ben ');
  const stream = await openStream(address, me, 2);

  expect(body).toMatchObject({ member: me.member, key: me.key, seq: 2, project: '{"new":1}' });
  expect((await stream.next())?.data).toEqual({
    members: [
      { member: ada.member, name: 'Ada', color: 0 },
      { member: me.member, name: 'Ben', color: 1 },
    ],
    host: ada.member,
    access: 'open',
  });
  expect((await stream.next())?.data).toEqual({
    seq: 3,
    from: ada.member,
    id: 'c',
    step: { do: 'c' },
  });
});

test('a snapshot that is not newer is refused', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  await sendSteps(address, ada, 0, ['a']);
  await callAs(address, ada, 'snapshot', { seq: 1, project: '{}' });

  expect(await callAs(address, ada, 'snapshot', { seq: 1, project: '{}' })).toEqual({
    status: 409,
    body: { error: 'old-snapshot' },
  });
});

test('a snapshot ahead of the room is refused', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);

  expect((await callAs(address, ada, 'snapshot', { seq: 1, project: '{}' })).status).toBe(400);
});

test('a stream whose steps are no longer kept is told to restart, and ends', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  await sendSteps(address, ada, 0, ['a', 'b', 'c']);
  await callAs(address, ada, 'snapshot', { seq: 2, project: '{}' });
  // The steps up to one snapshot are dropped when the next one comes.
  await callAs(address, ada, 'snapshot', { seq: 3, project: '{}' });

  const stream = await openStream(address, ada, 1);

  expect(await stream.next()).toEqual({ name: 'restart', data: {} });
  expect(await stream.next()).toBeUndefined();
});

test('a stream a little older than the newest snapshot still goes on', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  await sendSteps(address, ada, 0, ['a', 'b']);
  await callAs(address, ada, 'snapshot', { seq: 2, project: '{}' });

  const stream = await openStream(address, ada, 1);

  expect((await stream.next())?.name).toBe('members');
  expect((await nextNamed(stream, 'step')).data.seq).toBe(2);
});

test('a room full of steps takes more only after a snapshot, and loses none', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  await sendBigSteps(address, ada, 0, 9);
  await sendBigSteps(address, ada, 9, 9);

  expect(await sendBigSteps(address, ada, 18, 9)).toEqual({
    status: 429,
    body: { error: 'too-many' },
  });
  await callAs(address, ada, 'snapshot', { seq: 18, project: '{}' });
  expect((await sendBigSteps(address, ada, 18, 9)).body).toEqual({ seq: 27 });
});

test('a room keeps only so many steps, however small', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  for (let after = 0; after < 10_000; after += 50) {
    const ids = Array.from({ length: 50 }, (_item, index) => `step ${after + index}`);
    await sendSteps(address, ada, after, ids);
  }

  expect((await sendSteps(address, ada, 10_000, ['one more'])).status).toBe(429);
});

test('the projects and steps of all rooms share one memory limit', async () => {
  const address = await startRooms({ ROOMS_PROJECTS_MB: '4', TRUST_PROXY: 'yes' });
  const small = await makeRoom(address, '{}', '10.0.0.1');
  await makeRoom(address, 'x'.repeat(MEGABYTE), '10.0.0.2');
  await makeRoom(address, 'x'.repeat(MEGABYTE), '10.0.0.3');
  await makeRoom(address, 'x'.repeat(MEGABYTE), '10.0.0.4');
  await makeRoom(address, 'x'.repeat(MEGABYTE - 100), '10.0.0.5');

  const full = { status: 503, body: { error: 'server-full' } };
  const steps = [{ id: 'a', step: { text: 'x'.repeat(100) } }];
  expect(await callAs(address, small, 'steps', { after: 0, steps })).toEqual(full);
  const room = { name: 'Ben', project: 'x'.repeat(100) };
  expect(await post(address, room, '10.0.0.6')).toEqual(full);
});

test('a snapshot over 5 MB is too big', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  await sendSteps(address, ada, 0, ['a']);

  const project = 'x'.repeat(5 * MEGABYTE + 1);
  expect((await callAs(address, ada, 'snapshot', { seq: 1, project })).status).toBe(413);
});
