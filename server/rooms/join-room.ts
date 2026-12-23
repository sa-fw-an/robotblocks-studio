import type { Reply } from '../json.ts';
import { addWaiter } from './door.ts';
import type { PasswordCheck } from './entry.ts';
import { readName } from './names.ts';
import { addPass, findPass, hasEndedPass } from './passes.ts';
import { tellPlace } from './places.ts';
import { BAD_REQUEST, PASS_ENDED, ROOM_FULL, WRONG_PASSWORD } from './replies.ts';
import { MOST_MEMBERS } from './room-limits.ts';
import type { Pass, Room, Rooms } from './room-types.ts';
import { addMember } from './rooms.ts';

// A page that reloads comes back before its old self counts as gone, and would be here twice.
function dropClosedPages(room: Room, pass: Pass): void {
  for (const member of room.members.values()) {
    if (member.pass !== pass || member.streams.size > 0) continue;
    room.members.delete(member.id);
    if (member.place !== null) tellPlace(room, member);
  }
}

// The host always gets in, so nobody can fill the room to keep them out. Only their own tabs count then.
function isFullFor(room: Room, pass: Pass | undefined): boolean {
  const members = [...room.members.values()];
  const counted =
    pass?.isHost === true ? members.filter((member) => member.pass === pass) : members;
  return counted.length >= MOST_MEMBERS;
}

/** Someone who wants to join: what they sent, their address, and what the check of their password gave. */
export type Joiner = { body: unknown; address: string; check: PasswordCheck };

// The reply for someone without a pass who may not come in now, or undefined when they may.
function askAtDoor(rooms: Rooms, room: Room, name: string, joiner: Joiner): Reply | undefined {
  const { entry } = room;
  // The host may have changed the password while this one was checked.
  if (entry.access === 'password' && joiner.check.provedEntry !== entry) return WRONG_PASSWORD;
  if (entry.access !== 'ask') return undefined;
  return addWaiter(room, name, { address: joiner.address, time: rooms.now() });
}

/** Lets one more person in with the newest snapshot, or makes them wait at the door. Their event stream brings the steps after it. */
export function joinRoom(rooms: Rooms, room: Room, joiner: Joiner): Reply {
  const { body, check } = joiner;
  if (hasEndedPass(room, body)) return PASS_ENDED;
  if (check.refusal !== undefined) return check.refusal;
  const name = readName(body);
  if (name === undefined) return BAD_REQUEST;
  const found = findPass(room, body);
  if (found !== undefined) dropClosedPages(room, found.pass);
  if (isFullFor(room, found?.pass)) return ROOM_FULL;
  const refusal = found === undefined ? askAtDoor(rooms, room, name, joiner) : undefined;
  if (refusal !== undefined) return refusal;
  const { pass, text } = found ?? addPass(room, false);
  const { id, key } = addMember(room, name, pass, rooms.now);
  const project = room.project.toString();
  return {
    status: 200,
    body: { member: id, key, seq: room.projectSeq, project, pass: text, access: room.entry.access },
  };
}
