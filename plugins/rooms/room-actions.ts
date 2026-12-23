import { readJoined, readMadeRoom } from './read-answers';
import type { Joined, Seat } from './read-answers';
import { forgetRoom, readName, readRememberedRoom, rememberName, rememberRoom } from './remembered';
import { callRooms, leaveSeat } from './room-calls';
import { openRoom } from './room-connection';
import { fetchFiles, sendFiles } from './room-files';
import { closeLine } from './room-line';
import { makeRoomEvents, show } from './room-state';
import type { RoomState } from './room-state';
import { filesInProject } from './step-parts';

// This plugin's text key for each error the server gives, and for a project that doesn't open. Any other is `noAnswer`.
const PROBLEM_KEYS: Readonly<Record<string, string>> = {
  'no-room': 'problems.noRoom',
  'cant-open': 'problems.cantOpen',
  'room-full': 'problems.roomFull',
  'server-full': 'problems.serverFull',
  'too-big': 'problems.tooBig',
  'too-many': 'problems.tooMany',
};

function showProblem(state: RoomState, error: string): void {
  show(state, { kind: 'out', problem: PROBLEM_KEYS[error] ?? 'problems.noAnswer' });
}

/** Leaves the room. The project stays open here, with everything in it. */
export function leaveRoom(state: RoomState): void {
  if (state.line === undefined) return;
  leaveSeat(state.server, state.line.seat);
  closeLine(state.line);
  state.line = undefined;
  forgetRoom();
  show(state, { kind: 'out' });
}

// The open project the room is for, and what it already has.
type From = { project: string; seq: number; agreedText?: string };

async function enter(state: RoomState, seat: Seat, name: string, from: From): Promise<void> {
  const { api, server } = state;
  const check = await server.checkFeature('rooms');
  if (!check.isOn) {
    showProblem(state, 'no-answer');
    return;
  }
  // Another project was opened during the wait: the room must not change that one.
  if (api.program.read().id !== from.project) {
    leaveSeat(state.server, seat);
    show(state, { kind: 'out' });
    return;
  }
  state.project = from.project;
  const remember = (now: Seat) => {
    rememberRoom({ ...now, project: state.project });
  };
  const events = makeRoomEvents(state, remember, () => {
    state.line = undefined;
    forgetRoom();
    show(state, { kind: 'out', problem: 'problems.ended' });
    api.notify('problems.ended', { kind: 'warning' });
  });
  remember(seat);
  const { room, member: me } = seat;
  show(state, { kind: 'in', room, me, isLive: false, members: [], blocks: {} });
  state.line = openRoom({ api, server, address: check.address, name, events, seat }, from);
}

/** Makes a room for the open project. */
export async function makeRoom(state: RoomState, name: string): Promise<void> {
  const { api, server } = state;
  show(state, { kind: 'busy' });
  rememberName(name);
  const before = api.program.read();
  const project = JSON.stringify(before);
  const answer = await callRooms(server, '', { name, project });
  const seat = answer.isOk ? readMadeRoom(answer.value) : undefined;
  if (seat === undefined) {
    showProblem(state, answer.isOk ? 'no-answer' : answer.error);
    return;
  }
  const problem = await sendFiles(state, seat, before.assets);
  if (problem !== undefined) api.notify('tooBig', { kind: 'warning' });
  // Edits made while the room was being made are not in it: the room's project is put back.
  const isSame = api.program.read() === before;
  const agreedText = isSame ? undefined : project;
  await enter(state, seat, name, { project: before.id, seq: 0, agreedText });
}

// Takes a place in a room and fetches the files its project needs. Undefined, with the problem showing, when it can't.
async function takeSeat(
  state: RoomState,
  room: string,
  name: string,
): Promise<{ seat: Seat; joined: Joined } | undefined> {
  show(state, { kind: 'busy' });
  const answer = await callRooms(state.server, `/${room}/join`, { name });
  const joined = answer.isOk ? readJoined(answer.value) : undefined;
  if (joined === undefined) {
    showProblem(state, answer.isOk ? 'no-answer' : answer.error);
    return undefined;
  }
  const seat = { room, member: joined.member, key: joined.key };
  await fetchFiles(state, seat, filesInProject(joined.project));
  return { seat, joined };
}

/** Joins a room. Its project opens as a project of its own, so nothing here is replaced. */
export async function joinRoom(state: RoomState, room: string, name: string): Promise<void> {
  rememberName(name);
  const taken = await takeSeat(state, room, name);
  if (taken === undefined) return;
  const { seat, joined } = taken;
  const { api } = state;
  try {
    await api.files.openAsNew(joined.project);
  } catch {
    // The project is from a newer version of the app, or damaged.
    leaveSeat(state.server, seat);
    showProblem(state, 'cant-open');
    return;
  }
  await enter(state, seat, name, { project: api.program.read().id, seq: joined.seq });
}

/** After a reload, goes back to the room this tab was in, if its project is the open one. */
export async function goBackToRoom(state: RoomState): Promise<void> {
  const remembered = readRememberedRoom();
  if (remembered === undefined) return;
  const check = await state.server.checkFeature('rooms');
  // The server or the project may not be ready yet: this is called again when either one is.
  if (!check.isOn || state.api.program.read().id !== remembered.project) return;
  if (state.shown.kind !== 'out' || state.shown.invitedTo !== undefined) return;
  const name = readName();
  leaveSeat(state.server, remembered);
  const taken = await takeSeat(state, remembered.room, name);
  if (taken === undefined) {
    forgetRoom();
    return;
  }
  const { seat, joined } = taken;
  const { seq, project: agreedText } = joined;
  await enter(state, seat, name, { project: remembered.project, seq, agreedText });
}
