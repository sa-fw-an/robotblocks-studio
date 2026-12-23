import type { WaitingStep, WorkspacePlace } from '@rbs/plugin-api';
import type { ServerAnswer, ServerCheckService } from '../server-check/services';
import type { DoorPlace, Seat } from './read-answers';

// Every room route is under this path of the server.
const ROOMS_PATH = '/api/rooms';
// Long enough for a project or a sound on a slow line.
const ANSWER_WAIT_MS = 30_000;
const PLACE_WAIT_MS = 5000;

/** Calls one room route. With a body it is a POST. Never throws. */
export function callRooms(
  server: ServerCheckService,
  path: string,
  body?: object,
): Promise<ServerAnswer> {
  return server.call(`${ROOMS_PATH}${path}`, { body, waitMs: ANSWER_WAIT_MS });
}

/** Sends steps made after step `after`. The server refuses them with `behind` when there are newer ones. */
export function sendSteps(
  server: ServerCheckService,
  seat: Seat,
  after: number,
  steps: readonly WaitingStep[],
): Promise<ServerAnswer> {
  const { room, member, key } = seat;
  return callRooms(server, `/${room}/steps`, { member, key, after, steps });
}

/** The address of the room's event stream, from the step after `after` on. */
export function streamAddress(address: string, seat: Seat, after: number): string {
  const query = new URLSearchParams({
    member: seat.member,
    key: seat.key,
    after: String(after),
  });
  return `${address}${ROOMS_PATH}/${seat.room}/events?${query.toString()}`;
}

/** Sends where this app's pointer is. Nobody waits long for the answer: a newer place follows soon. */
export function sendPlace(
  server: ServerCheckService,
  { room, member, key }: Seat,
  place: WorkspacePlace | null,
): Promise<ServerAnswer> {
  const body = { member, key, place };
  return server.call(`${ROOMS_PATH}/${room}/place`, { body, waitMs: PLACE_WAIT_MS });
}

/** The address of the event stream for someone who waits at a room's door. */
export function doorAddress(address: string, room: string, { waiting, key }: DoorPlace): string {
  const query = new URLSearchParams({ waiting, key });
  return `${address}${ROOMS_PATH}/${room}/door?${query.toString()}`;
}

/** Gives up a place in a room. Nothing waits for the answer: the server also ends a place nobody uses. */
export function leaveSeat(server: ServerCheckService, { room, member, key }: Seat): void {
  void callRooms(server, `/${room}/leave`, { member, key });
}
