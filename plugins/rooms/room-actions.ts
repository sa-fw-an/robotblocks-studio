import type { SharedProject, SharingOptions } from '@rbs/plugin-api';
import { waitAtDoor } from './door';
import { CANT_OPEN, isPassRefused, problemKey } from './problems';
import { readDoorPlace, readJoined, readMadeRoom } from './read-answers';
import type { DoorPlace, Joined, Seat } from './read-answers';
import type { Access } from './read-people';
import type { RememberedRoom } from './remembered';
import { forgetRoom, readName, readRememberedRoom, rememberName, rememberRoom } from './remembered';
import { callRooms, leaveSeat } from './room-calls';
import { openRoom, sendWaiting } from './room-connection';
import { NO_SPACE_ERRORS, fetchFiles, sendFiles } from './room-files';
import { closeLine } from './room-line';
import { holdSeat } from './seat-lock';
import { makeRoomEvents } from './room-events';
import { show } from './room-state';
import type { RoomState } from './room-state';
import { filesInProject } from './step-parts';

function showProblem(state: RoomState, error: string): void {
  show(state, { kind: 'out', problem: problemKey(error) });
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
  const events = makeRoomEvents(state, remember, (problem) => {
    state.line = undefined;
    // After a reload the app may be newer, and able to open the room.
    if (problem !== CANT_OPEN) forgetRoom();
    show(state, { kind: 'out', problem });
    api.notify(problem, { kind: 'warning' });
  });
  remember(seat);
  const { room, member: me } = seat;
  state.places = {};
  state.letIn.clear();
  const nobody = { members: [], host: '', askers: [], blocks: {} };
  show(state, { kind: 'in', room, me, isLive: false, access: 'open', ...nobody });
  state.line = openRoom({ api, server, address: check.address, name, events, seat, shared });
}

/** Who may come into a new room. A password goes only, and always, with `password`. */
export type Entry = { access: Access; password?: string | undefined };

/** Makes a room for the open project. */
export async function makeRoom(
  state: RoomState,
  name: string,
  entry: Entry = { access: 'open' },
): Promise<void> {
  const { api, server } = state;
  show(state, { kind: 'out', isBusy: true });
  rememberName(name);
  const shared = startSharing(state, { seq: 0 });
  const { assets } = api.program.read();
  const answer = await callRooms(server, '', { name, project: shared.agreedText(), ...entry });
  const seat = answer.isOk ? readMadeRoom(answer.value) : undefined;
  if (seat === undefined) {
    shared.stop();
    showProblem(state, answer.isOk ? 'no-answer' : answer.error);
    return;
  }
  const problem = await sendFiles(state, seat, assets);
  if (problem !== undefined) {
    const words = NO_SPACE_ERRORS.includes(problem) ? 'tooBig' : problemKey(problem);
    api.notify(words, { kind: 'warning' });
  }
  await enter(state, seat, name, shared);
}

/** What opens a room that isn't open to everyone: its password, or the pass this app has for it. */
type WayIn = { password?: string | undefined; pass?: string | undefined };

// The invitation stays while another try can work.
function showJoinProblem(state: RoomState, room: string, error: string, way: WayIn): void {
  if (error === 'no-room') {
    showProblem(state, error);
    return;
  }
  const isAsked = error === 'password-needed';
  const needsPassword = isAsked || error === 'wrong-password' || way.password !== undefined;
  const problem = isAsked ? undefined : problemKey(error);
  // A pass stays good after any other error, like when the room is full just now.
  const pass = isPassRefused(error) ? undefined : way.pass;
  show(state, { kind: 'out', invitedTo: room, needsPassword, problem, pass });
}

// Takes a place in a room and fetches the files its project needs. Undefined when it can't now: the tool then shows why, or that it waits.
async function takeSeat(
  state: RoomState,
  room: string,
  name: string,
  way: WayIn,
): Promise<{ seat: Seat; joined: Joined } | undefined> {
  show(state, { ...state.shown, kind: 'out', problem: undefined, isBusy: true });
  const answer = await callRooms(state.server, `/${room}/join`, { name, ...way });
  if (!answer.isOk) {
    showJoinProblem(state, room, answer.error, way);
    return undefined;
  }
  const place = readDoorPlace(answer.value);
  if (place !== undefined) {
    await askHost(state, room, name, place);
    return undefined;
  }
  const joined = readJoined(answer.value);
  if (joined === undefined) {
    showJoinProblem(state, room, 'no-answer', way);
    return undefined;
  }
  const seat = { room, member: joined.member, key: joined.key, pass: joined.pass };
  await fetchFiles(state, seat, filesInProject(joined.project));
  return { seat, joined };
}

// Waits for the host. Once let in, it joins with the pass it got.
async function askHost(
  state: RoomState,
  room: string,
  name: string,
  place: DoorPlace,
): Promise<void> {
  const check = await state.server.checkFeature('rooms');
  if (!check.isOn) {
    showJoinProblem(state, room, 'no-answer', {});
    return;
  }
  const comeIn = (pass: string) => {
    show(state, { kind: 'out', invitedTo: room, pass });
    void joinRoom(state, room, name, { pass });
  };
  waitAtDoor(state, { address: check.address, room, place, comeIn });
}

// The room's project is from a newer version of the app, or damaged.
function giveUpOpening(state: RoomState, seat: Seat): void {
  leaveSeat(state.server, seat);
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
export async function joinRoom(
  state: RoomState,
  room: string,
  name: string,
  way: WayIn = {},
): Promise<void> {
  rememberName(name);
  const taken = await takeSeat(state, room, name, way);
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
  const taken = await takeSeat(state, remembered.room, name, { pass: remembered.pass });
  if (taken === undefined) {
    // While the pass may still be good, the next reload tries again: it can be the host's.
    if (state.shown.kind !== 'out' || state.shown.pass === undefined) forgetRoom();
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
