import type { DoorPlace } from './read-answers';
import { readPass } from './read-answers';
import { doorAddress } from './room-calls';
import { show } from './room-state';
import type { RoomState } from './room-state';

// EventSource.CLOSED: the browser has given up on the stream and won't try again.
const CLOSED = 2;

export function closeDoor(state: RoomState): void {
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

/** Waits until the host answers, then calls `comeIn` with the pass that opens the room. */
export function waitAtDoor(
  state: RoomState,
  door: { address: string; room: string; place: DoorPlace },
  comeIn: (pass: string) => void,
): void {
  const { address, room, place } = door;
  closeDoor(state);
  show(state, { kind: 'waiting', room });
  const stream = new EventSource(doorAddress(address, room, place));
  state.door = stream;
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
  stream.addEventListener('error', () => {
    // After a short break the browser opens the stream again by itself.
    if (stream.readyState === CLOSED) endWait();
  });
}
