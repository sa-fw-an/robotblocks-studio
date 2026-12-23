import { expect, test } from 'vitest';
import { callAs, makeRoom, nextNamed, openStream, post, startRooms } from './room-server.ts';
import type { Me } from './room-server.ts';

async function enter(address: string, room: string, name: string, pass?: unknown) {
  const { body } = await post(`${address}/${room}/join`, { name, pass });
  return { room, member: String(body.member), key: String(body.key), pass: body.pass };
}

// The colors a new stream is told, by the order people came.
async function readColors(address: string, me: Me): Promise<number[]> {
  const { data } = await nextNamed(await openStream(address, me), 'members');
  // The server's own list, as its README gives it.
  return (data.members as { color: number }[]).map(({ color }) => color);
}

test('a new person gets the lowest color nobody here has', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const ben = await enter(address, ada.room, 'Ben');
  await enter(address, ada.room, 'Cy');
  expect(await readColors(address, ada)).toEqual([0, 1, 2]);

  await callAs(address, ben, 'leave');
  await enter(address, ada.room, 'Dee');

  expect(await readColors(address, ada)).toEqual([0, 2, 1]);
});

test('someone who comes back with their pass gets the same color while it is free', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const ben = await enter(address, ada.room, 'Ben');
  const cy = await enter(address, ada.room, 'Cy');
  await callAs(address, ben, 'leave');
  await callAs(address, cy, 'leave');

  const cyAgain = await enter(address, ada.room, 'Cy', cy.pass);
  expect(await readColors(address, ada)).toEqual([0, 2]);

  await callAs(address, cyAgain, 'leave');
  await enter(address, ada.room, 'Dee');
  await enter(address, ada.room, 'Eve');
  await enter(address, ada.room, 'Cy', cy.pass);
  expect(await readColors(address, ada)).toEqual([0, 1, 2, 3]);
});

test('two tabs of one person have one color', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const ben = await enter(address, ada.room, 'Ben');
  await openStream(address, ben);
  await enter(address, ada.room, 'Ben', ben.pass);

  expect(await readColors(address, ada)).toEqual([0, 1, 1]);
});

test('with more than eight people, the colors start again', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  for (let count = 0; count < 9; count += 1) await enter(address, ada.room, 'Ben');

  expect(await readColors(address, ada)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0, 1]);
});
