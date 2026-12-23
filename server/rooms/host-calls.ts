import { fieldOf, NOT_FOUND } from '../json.ts';
import type { Reply } from '../json.ts';
import { answerWaiter, letEveryoneIn } from './door.ts';
import { readEntry } from './entry.ts';
import { REMOVED_EVENT, tellMembers } from './member-streams.ts';
import { endFreePasses } from './passes.ts';
import { BAD_REQUEST, DONE, NOT_HOST, TOO_MANY } from './replies.ts';
import type { Member, Room, Rooms } from './room-types.ts';
import { removeMember } from './rooms.ts';

/** Lets in or turns away one person who waits. */
export function answerAsk(rooms: Rooms, room: Room, body: unknown): Reply {
  const waiting = fieldOf(body, 'waiting');
  const isLetIn = fieldOf(body, 'isLetIn');
  if (typeof waiting !== 'string' || typeof isLetIn !== 'boolean') return BAD_REQUEST;
  return answerWaiter(room, waiting, isLetIn, rooms.now()) ? DONE : NOT_FOUND;
}

/** Changes who may come in from now on. Passes given before stay good. */
export async function changeAccess(
  rooms: Rooms,
  room: Room,
  host: Member,
  body: unknown,
): Promise<Reply> {
  if (!host.mayChangeAccess(host.id)) return TOO_MANY;
  room.accessCalls += 1;
  const callNumber = room.accessCalls;
  const entry = await readEntry(rooms, body);
  if ('status' in entry) return entry;
  // While the password was hashed, the host may have left, or the real one may have come back.
  if (room.hostId !== host.id) return NOT_HOST;
  // A newer choice was made meanwhile, and it stands.
  if (callNumber < room.entryCall) return DONE;
  room.entryCall = callNumber;
  room.entry = entry;
  tellMembers(room);
  if (entry.access === 'open') letEveryoneIn(room, rooms.now());
  return DONE;
}

/** Puts someone out of the room, on every tab they have open, and ends their passes with every other that nobody here holds. */
export function removePerson(rooms: Rooms, room: Room, host: Member, body: unknown): Reply {
  const who = fieldOf(body, 'who');
  if (typeof who !== 'string') return BAD_REQUEST;
  const person = room.members.get(who);
  if (person === undefined) return NOT_FOUND;
  if (person.pass === host.pass) return BAD_REQUEST;
  for (const member of room.members.values()) {
    if (member.pass === person.pass) removeMember(rooms, room, member, REMOVED_EVENT);
  }
  endFreePasses(room);
  return DONE;
}
