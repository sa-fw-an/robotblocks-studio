import type { SharedProject, SharingOptions } from '@rbs/plugin-api';
import { readJoined, readMadeRoom } from './read-answers';
import type { Joined, Seat } from './read-answers';
import type { RememberedRoom } from './remembered';
import { forgetRoom, readName, readRememberedRoom, rememberName, rememberRoom } from './remembered';
import { callRooms, leaveSeat } from './room-calls';
import { openRoom, sendWaiting } from './room-connection';
import { fetchFiles, sendFiles } from './room-files';
import { closeLine } from './room-line';
import { holdSeat } from './seat-lock';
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

// Sharing starts before the room is open, so an edit made during the wait goes to the others too.
function startSharing(
  state: RoomState,
  options: Pick<SharingOptions, 'seq' | 'agreedText'>,
): SharedProject {
  const onWaiting = () => {
    if (state.line !== undefined) void sendWaiting(state.line);
  };
  return state.api.sharing.start({ ...options, onWaiting });
}

function rememberSeat(state: RoomState, seat: Seat): void {
  rememberRoom({ ...seat, project: state.api.program.read().id });
  void holdSeat(seat);
}

async function enter(
  state: RoomState,
  seat: Seat,
  name: string,
  shared: SharedProject,
): Promise<void> {
  const { api, server } = state;
  const check = await server.checkFeature('rooms');
  if (!check.isOn) {
    shared.stop();
    showProblem(state, 'no-answer');
    return;
  }
  // Another project was opened during the wait: the room must not change that one.
  if (!shared.isOn()) {
    leaveSeat(server, seat);
    show(state, { kind: 'out' });
    return;
  }
  const remember = (now: Seat) => {
    rememberSeat(state, now);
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
  state.line = openRoom({ api, server, address: check.address, name, events, seat, shared });
}

/** Makes a room for the open project. */
export async function makeRoom(state: RoomState, name: string): Promise<void> {
  const { api, server } = state;
  show(state, { kind: 'out', isBusy: true });
  rememberName(name);
  const shared = startSharing(state, { seq: 0 });
  const { assets } = api.program.read();
  const answer = await callRooms(server, '', { name, project: shared.agreedText() });
  const seat = answer.isOk ? readMadeRoom(answer.value) : undefined;
  if (seat === undefined) {
    shared.stop();
    showProblem(state, answer.isOk ? 'no-answer' : answer.error);
    return;
  }
  const problem = await sendFiles(state, seat, assets);
  if (problem !== undefined) api.notify('tooBig', { kind: 'warning' });
  await enter(state, seat, name, shared);
}

// Takes a place in a room and fetches the files its project needs. Undefined, with the problem showing, when it can't.
async function takeSeat(
  state: RoomState,
  room: string,
  name: string,
): Promise<{ seat: Seat; joined: Joined } | undefined> {
  show(state, { ...state.shown, kind: 'out', problem: undefined, isBusy: true });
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

// The room's project is from a newer version of the app, or damaged.
function giveUpOpening(state: RoomState, seat: Seat): void {
  leaveSeat(state.server, seat);
  forgetRoom();
  showProblem(state, 'cant-open');
}

// Opens the room's project as a new one, and shares it from the moment it is open.
async function openAndShare(
  state: RoomState,
  { seq, project }: Joined,
): Promise<SharedProject | undefined> {
  const { api } = state;
  let shared: SharedProject | undefined;
  const stopListening = api.messages.on('program.opened', () => {
    shared = startSharing(state, { seq });
  });
  try {
    await api.files.openAsNew(project);
    return shared;
  } catch {
    shared?.stop();
    return undefined;
  } finally {
    stopListening();
  }
}

/** Joins a room. Its project opens as a project of its own, so nothing here is replaced. */
export async function joinRoom(state: RoomState, room: string, name: string): Promise<void> {
  rememberName(name);
  const taken = await takeSeat(state, room, name);
  if (taken === undefined) return;
  const shared = await openAndShare(state, taken.joined);
  if (shared === undefined) giveUpOpening(state, taken.seat);
  else await enter(state, taken.seat, name, shared);
}

// The open project's id. Undefined while the app is still starting: plugins start before there is a project to read.
function findOpenProject({ api }: RoomState): string | undefined {
  try {
    return api.program.read().id;
  } catch {
    // `program.opened` comes once there is one, and asks again.
    return undefined;
  }
}

// The room this tab was in, when it can go back to it now.
async function findRoomToGoBackTo(state: RoomState): Promise<RememberedRoom | undefined> {
  const remembered = readRememberedRoom();
  if (remembered === undefined) return undefined;
  const check = await state.server.checkFeature('rooms');
  // The server or the project may not be ready yet: this is asked again when either one is.
  if (!check.isOn || findOpenProject(state) !== remembered.project) return undefined;
  if (await holdSeat(remembered)) return remembered;
  // This tab is a copy of one that is still in the room.
  forgetRoom();
  return undefined;
}

/** After a reload, goes back to the room this tab was in, if its project is the open one. */
export async function goBackToRoom(state: RoomState): Promise<void> {
  const remembered = await findRoomToGoBackTo(state);
  const { shown } = state;
  if (remembered === undefined || shown.kind !== 'out') return;
  if (shown.invitedTo !== undefined || shown.isBusy === true) return;
  const name = readName();
  leaveSeat(state.server, remembered);
  const taken = await takeSeat(state, remembered.room, name);
  if (taken === undefined) {
    forgetRoom();
    return;
  }
  const { seat, joined } = taken;
  if (state.api.program.read().id !== remembered.project) {
    leaveSeat(state.server, seat);
    show(state, { kind: 'out' });
    return;
  }
  let shared: SharedProject;
  try {
    shared = startSharing(state, { seq: joined.seq, agreedText: joined.project });
  } catch {
    giveUpOpening(state, seat);
    return;
  }
  await enter(state, seat, name, shared);
}
