import type { DoorPlace } from './read-answers';
import { readPass } from './read-answers';
import { doorAddress } from './room-calls';
import { QUIET_LIMIT_MS } from './room-line';
import { show } from './room-state';
import type { RoomState } from './room-state';

// EventSource.CLOSED: the browser has given up on the stream and won't try again.
const CLOSED = 2;

export function closeDoor(state: RoomState): void {
  clearTimeout(state.doorTimer);
  state.door?.close();
  state.door = undefined;
}

/** Stops waiting to be let in. The invitation stays, to ask again. */
export function stopWaiting(state: RoomState): void {
  if (state.shown.kind !== 'waiting') return;
  closeDoor(state);
  show(state, { kind: 'out', invitedTo: state.shown.room });
}

function readEvent(event: MessageEvent): unknown {
  try {
    return JSON.parse(String(event.data));
  } catch {
    // Broken JSON reads as an event with nothing in it.
    return undefined;
  }
}

type Door = { address: string; room: string; place: DoorPlace; comeIn: (pass: string) => void };

// A stream can stop without the browser noticing. Opened again, it brings an answer given meanwhile.
function waitForQuiet(state: RoomState, door: Door): void {
  clearTimeout(state.doorTimer);
  state.doorTimer = setTimeout(() => {
    openDoor(state, door);
  }, QUIET_LIMIT_MS);
}

function openDoor(state: RoomState, door: Door): void {
  const { address, room, place, comeIn } = door;
  closeDoor(state);
  const stream = new EventSource(doorAddress(address, room, place));
  state.door = stream;
  waitForQuiet(state, door);
  const endWait = () => {
    closeDoor(state);
    show(state, { kind: 'out', invitedTo: room, problem: 'problems.waitEnded' });
  };
  stream.addEventListener('let-in', (event) => {
    const pass = readPass(readEvent(event));
    closeDoor(state);
    if (pass !== undefined) comeIn(pass);
  });
  stream.addEventListener('turned-away', () => {
    closeDoor(state);
    show(state, { kind: 'out', problem: 'problems.turnedAway' });
    state.api.notify('problems.turnedAway', { kind: 'warning' });
  });
  stream.addEventListener('ended', endWait);
  stream.addEventListener('ping', () => {
    waitForQuiet(state, door);
  });
  stream.addEventListener('error', () => {
    // After a short break the browser opens the stream again by itself.
    if (stream.readyState === CLOSED) endWait();
  });
}

/** Waits until the host answers, then calls `comeIn` with the pass that opens the room. */
export function waitAtDoor(state: RoomState, door: Door): void {
  show(state, { kind: 'waiting', room: door.room });
  state.api.announce('waiting');
  openDoor(state, door);
}
