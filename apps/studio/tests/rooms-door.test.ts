import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { stopWaiting } from '../../../plugins/rooms/door';
import { answerAsker, changeAccess, removePerson } from '../../../plugins/rooms/host-actions';
import { joinRoom } from '../../../plugins/rooms/room-actions';
import { findRoomState } from '../../../plugins/rooms/room-state';
import type { FakeRooms } from './fake-rooms';
import {
  ROOM,
  endFakeRooms,
  keepSessionStorage,
  settle,
  shownTo,
  startAna,
  startFakeRooms,
  startPerson,
  startTwo,
} from './rooms-base';
import type { RoomPerson } from './rooms-base';
import { openProject, readTestFile } from './test-base';

let rooms: FakeRooms;

beforeEach(() => {
  rooms = startFakeRooms();
});

afterEach(endFakeRooms);

async function join(person: RoomPerson, password?: string): Promise<void> {
  await joinRoom(findRoomState(person.api), ROOM, 'Ben', { password });
  await settle();
}

async function startAsking(): Promise<[RoomPerson, RoomPerson]> {
  const [ana, ben] = [await startAna(rooms, { access: 'ask' }), await startPerson(rooms)];
  await join(ben);
  return [ana, ben];
}

test('a room with a password asks for it, says when it is wrong, and opens with the right one', async () => {
  await startAna(rooms, { access: 'password', password: 'blue whale' });
  const ben = await startPerson(rooms);

  await join(ben);
  expect(shownTo(ben)).toMatchObject({ kind: 'out', invitedTo: ROOM, needsPassword: true });
  await join(ben, 'red whale');
  expect(shownTo(ben)).toMatchObject({ needsPassword: true, problem: 'problems.wrongPassword' });
  await join(ben, 'blue whale');

  expect(shownTo(ben)).toMatchObject({ kind: 'in', access: 'password' });
});

test('someone who asks waits, and comes in once the host lets them in', async () => {
  const [ana, ben] = await startAsking();
  expect(shownTo(ben)).toMatchObject({ kind: 'waiting', room: ROOM });
  expect(shownTo(ana)).toMatchObject({ askers: [{ name: 'Ben' }] });

  await answerAsker(findRoomState(ana.api), 'waiting1', true);
  await settle();

  expect(shownTo(ben)).toMatchObject({ kind: 'in', members: [{ name: 'Ana' }, { name: 'Ben' }] });
  expect(shownTo(ana)).toMatchObject({ askers: [] });
});

test('the host is told by name who asks, once each', async () => {
  const [ana] = await startAsking();
  rooms.loseStreams();
  await settle();

  const asked = ana.base.notified.filter((words) => words === 'rooms.someoneAsks');
  expect(asked).toHaveLength(1);
});

test('the host who let someone in gets no notification that they joined', async () => {
  const [ana] = await startAsking();
  await answerAsker(findRoomState(ana.api), 'waiting1', true);
  await settle();
  expect(ana.base.notified).not.toContain('rooms.someoneJoined');

  await changeAccess(findRoomState(ana.api), 'open');
  await join(await startPerson(rooms));
  expect(ana.base.notified).toContain('rooms.someoneJoined');
});

test('someone at the door whose stream went quiet opens it again and hears the answer', async () => {
  const [ana, ben] = await startAsking();
  rooms.silenceDoor();
  await answerAsker(findRoomState(ana.api), 'waiting1', true);
  await settle();
  expect(shownTo(ben)).toMatchObject({ kind: 'waiting' });

  await vi.advanceTimersByTimeAsync(60_000);

  expect(shownTo(ben)).toMatchObject({ kind: 'in' });
});

test('someone turned away hears so, and opens nothing', async () => {
  const [ana, ben] = await startAsking();
  await answerAsker(findRoomState(ana.api), 'waiting1', false);
  await settle();

  expect(shownTo(ben)).toEqual({ kind: 'out', problem: 'problems.turnedAway' });
});

test('someone who stops waiting can ask again', async () => {
  const [ana, ben] = await startAsking();
  stopWaiting(findRoomState(ben.api));
  await settle();
  expect(shownTo(ana)).toMatchObject({ askers: [] });
  await answerAsker(findRoomState(ana.api), 'waiting1', true);
  await settle();

  expect(shownTo(ben)).toEqual({ kind: 'out', invitedTo: ROOM });
});

test('someone the host removes is out and hears so, and keeps the project', async () => {
  const [ana, ben] = await startTwo(rooms);
  await removePerson(findRoomState(ana.api), 'member2');
  await settle();

  expect(shownTo(ben)).toEqual({ kind: 'out', problem: 'problems.removed' });
  expect(ben.base.program.read().id).toBe('p_joined');
  expect(shownTo(ana)).toMatchObject({ members: [{ name: 'Ana' }] });
});

test('someone removed while their connection was lost is out, and does not keep asking', async () => {
  const [ana, ben] = await startTwo(rooms);
  await changeAccess(findRoomState(ana.api), 'ask');
  rooms.loseStreams();
  await removePerson(findRoomState(ana.api), 'member2');
  await vi.advanceTimersByTimeAsync(60_000);

  expect(shownTo(ben)).toEqual({ kind: 'out', problem: 'problems.passEnded' });
  expect(rooms.waiting).toEqual([]);
});

test('someone let in who finds the room full can try again without asking', async () => {
  const [ana, ben] = await startAsking();
  rooms.refused = { path: 'join', error: 'room-full' };
  await answerAsker(findRoomState(ana.api), 'waiting1', true);
  await settle();
  expect(shownTo(ben)).toMatchObject({ kind: 'out', problem: 'problems.roomFull' });

  rooms.refused = undefined;
  const { invitedTo = '', pass } = shownTo(ben) as { invitedTo?: string; pass?: string };
  await joinRoom(findRoomState(ben.api), invitedTo, 'Ben', { pass });

  expect(shownTo(ben)).toMatchObject({ kind: 'in' });
});

test('a changed way in shows to everyone', async () => {
  const [ana, ben] = await startTwo(rooms);
  await changeAccess(findRoomState(ana.api), 'password', 'blue whale');
  await settle();

  expect(shownTo(ben)).toMatchObject({ access: 'password' });
  expect(rooms.password).toBe('blue whale');
});

test('a host call the server refuses says so', async () => {
  const [ana] = await startTwo(rooms);
  rooms.refused = { path: 'remove', error: 'not-host' };

  await removePerson(findRoomState(ana.api), 'member2');

  expect(ana.base.notified).toContain('rooms.problems.notHost');
});

test('a reload goes straight back into a room with a password', async () => {
  keepSessionStorage();
  await startAna(rooms, { access: 'password', password: 'blue whale' });
  const reloaded = await startPerson(rooms);
  openProject(reloaded.base, readTestFile('projects/logic-tour.json'));
  await settle();

  expect(shownTo(reloaded)).toMatchObject({ kind: 'in', isLive: true });
});

test('a host whose room is full just now goes back to it with the next reload', async () => {
  keepSessionStorage();
  await startAna(rooms, { access: 'password', password: 'blue whale' });
  const text = readTestFile('projects/logic-tour.json');
  rooms.refused = { path: 'join', error: 'room-full' };
  openProject((await startPerson(rooms)).base, text);
  await settle();

  rooms.refused = undefined;
  const reloaded = await startPerson(rooms);
  openProject(reloaded.base, text);
  await settle();

  expect(shownTo(reloaded)).toMatchObject({ kind: 'in', isLive: true });
});

test('a pass that ended while its person was away is used once, and then forgotten', async () => {
  keepSessionStorage();
  const ana = await startAna(rooms);
  rooms.refused = { path: 'join', error: 'pass-ended' };
  const text = readTestFile('projects/logic-tour.json');
  const reloaded = await startPerson(rooms);
  openProject(reloaded.base, text);
  await settle();
  expect(shownTo(reloaded)).toMatchObject({ kind: 'out', problem: 'problems.passEnded' });

  rooms.refused = undefined;
  const again = await startPerson(rooms);
  openProject(again.base, text);
  await settle();

  expect(shownTo(again)).toEqual({ kind: 'out' });
  expect(shownTo(ana)).toMatchObject({ kind: 'in' });
});
