import { problemKey } from './problems';
import type { Access } from './read-people';
import { callRooms } from './room-calls';
import type { RoomState } from './room-state';

// The person left before the call came: then there is nothing more to do.
const ALREADY_GONE = 'not-found';

// Calls a route only the host may use. False, with a notification, when it didn't work.
async function callAsHost(state: RoomState, route: string, body: object): Promise<boolean> {
  if (state.line === undefined) return false;
  const { room, member, key } = state.line.seat;
  const answer = await callRooms(state.server, `/${room}/${route}`, { member, key, ...body });
  if (answer.isOk || answer.error === ALREADY_GONE) return true;
  state.api.notify(problemKey(answer.error), { kind: 'warning' });
  return false;
}

/** Lets in someone who waits, or turns them away. */
export async function answerAsker(
  state: RoomState,
  waiting: string,
  isLetIn: boolean,
): Promise<void> {
  const askers = state.shown.kind === 'in' ? state.shown.askers : [];
  const name = askers.find((asker) => asker.waiting === waiting)?.name;
  // Before the call: they can come in before its answer is here.
  if (isLetIn && name !== undefined) state.letIn.add(name);
  const isDone = await callAsHost(state, 'answer', { waiting, isLetIn });
  if (!isDone && name !== undefined) state.letIn.delete(name);
}

/** Changes who may come in from now on. A password goes only, and always, with `password`. */
export function changeAccess(
  state: RoomState,
  access: Access,
  password?: string,
): Promise<boolean> {
  return callAsHost(state, 'access', { access, password });
}

/** Takes someone out of the room. */
export function removePerson(state: RoomState, who: string): Promise<boolean> {
  return callAsHost(state, 'remove', { who });
}
