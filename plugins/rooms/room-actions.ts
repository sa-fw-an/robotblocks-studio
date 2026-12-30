import type { Project, SharedProject, SharingOptions } from '@rbs/plugin-api';
import { waitAtDoor } from './door';
import { isPassRefused, problemKey } from './problems';
import { readDoorPlace, readJoined, readMadeRoom } from './read-answers';
import type { DoorPlace, Joined, Seat } from './read-answers';
import type { Access } from './read-people';
import {
  forgetRoom,
  hasOtherEdits,
  readName,
  readRememberedRoom,
  rememberName,
} from './remembered';
import type { RememberedRoom } from './remembered';
import { callRooms, leaveSeat } from './room-calls';
import { comeBack, makeLine, openRoom, takeEdit } from './room-connection';
import { NO_SPACE_ERRORS, fetchFiles, sendFiles } from './room-files';
import { closeLine, hasClosed } from './room-line';
import { holdSeat } from './seat-lock';
import { makeRoomEvents } from './room-events';
import { show } from './room-state';
import type { RoomState } from './room-state';
import { isToolOpen } from './tell-people';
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
function startSharing(state: RoomState, options: Omit<SharingOptions, 'onWaiting'>): SharedProject {
  const onWaiting = () => {
    if (state.line !== undefined) takeEdit(state.line);
  };
  return state.api.sharing.start({ ...options, onWaiting });
}

type PlaceInRoom = { seat: Seat; shared: SharedProject; myIds: readonly string[] };

// A room for the shared project, not open yet. The tool shows it from now on.
function takeRoom(state: RoomState, name: string, address: string | undefined, place: PlaceInRoom) {
  const { api, server } = state;
  const { seat, shared } = place;
  const events = makeRoomEvents(state, (problem) => {
    state.line = undefined;
    forgetRoom();
    show(state, { kind: 'out', problem });
    // The open tool says it at its foot.
    if (!isToolOpen(state)) api.notify(problem, { kind: 'warning' });
  });
  const { room, member: me } = seat;
  state.places = {};
  state.letIn.clear();
  const nobody = { members: [], host: '', askers: [], blocks: {} };
  const status = { isLive: false, isOpening: true };
  show(state, { kind: 'in', room, me, ...status, access: 'open', ...nobody });
  const myIds = new Set(place.myIds);
  state.line = makeLine({ api, server, address, name, events, seat, shared, myIds });
  return state.line;
}

async function enter(
  state: RoomState,
  seat: Seat,
  name: string,
  shared: SharedProject,
): Promise<void> {
  const check = await state.server.checkFeature('rooms');
  if (!check.isOn) {
    shared.stop();
    showProblem(state, 'no-answer');
    return;
  }
  // Another project was opened during the wait: the room must not change that one.
  if (!shared.isOn()) {
    leaveSeat(state.server, seat);
    show(state, { kind: 'out' });
    return;
  }
  void holdSeat(seat);
  openRoom(takeRoom(state, name, check.address, { seat, shared, myIds: [seat.member] }));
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

// The open project. Undefined while the app is still starting: plugins start before there is a project to read.
function findOpenProject({ api }: RoomState): Project | undefined {
  try {
    return api.program.read();
  } catch {
    // `program.opened` comes once there is one, and asks again.
    return undefined;
  }
}

// The room this tab was in, when the open project is still that room's.
function findRoomToGoBackTo(state: RoomState): RememberedRoom | undefined {
  const remembered = readRememberedRoom();
  const open = findOpenProject(state);
  if (remembered === undefined || remembered.projectId !== open?.id) return undefined;
  const { shown } = state;
  if (shown.kind !== 'out' || shown.isBusy === true) return undefined;
  const isInvitedElsewhere = ![undefined, remembered.seat.room].includes(shown.invitedTo);
  if (!isInvitedElsewhere && !hasOtherEdits(open, remembered)) return remembered;
  // The room would take the project back to how it was.
  forgetRoom();
  return undefined;
}

/** After a reload, goes back to the room this tab was in, if its project is the open one. It shares the project at
 * once, with the server there or not, so no edit is missed. */
export async function goBackToRoom(state: RoomState): Promise<void> {
  const remembered = findRoomToGoBackTo(state);
  if (remembered === undefined) return;
  const { seat, seq, agreedText, waiting, myIds } = remembered;
  const shared = startSharing(state, { seq, agreedText, waiting });
  const line = takeRoom(state, readName(), undefined, { seat, shared, myIds });
  if (await holdSeat(seat)) {
    if (!hasClosed(line)) await comeBack(line);
    return;
  }
  // This tab is a copy of one that is still in the room.
  closeLine(line);
  state.line = undefined;
  forgetRoom();
  show(state, { kind: 'out' });
}
