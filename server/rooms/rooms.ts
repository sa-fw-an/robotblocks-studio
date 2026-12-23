import { randomBytes, timingSafeEqual } from 'node:crypto';
import { fieldOf, readTrimmedText } from '../json.ts';
import type { Reply } from '../json.ts';
import { makeRateLimit } from '../rate-limit.ts';
import { countBytes, hasSpace } from './memory.ts';
import { endStreams, tellMembers } from './member-streams.ts';
import { BAD_REQUEST, FORBIDDEN, NO_ROOM, ROOM_FULL } from './replies.ts';
import { SERVER_FULL, TOO_BIG, TOO_MANY } from './replies.ts';
import {
  EMPTY_ROOM_MS,
  MEMBER_CALL_RULE,
  MOST_MEMBERS,
  MOST_NAME_CHARS,
  MOST_PROJECT_BYTES,
  MOST_ROOMS_A_CALLER,
  QUIET_MEMBER_MS,
} from './room-limits.ts';
import type { ServerLimits } from './room-limits.ts';
import type { Member, Room, Rooms } from './room-types.ts';
import { StepHistory } from './step-history.ts';

// 16 bytes are 128 bits: far too many to guess.
const ROOM_CODE_BYTES = 16;
const MEMBER_ID_BYTES = 9;
const KEY_BYTES = 32;

function makeCode(byteCount: number): string {
  return randomBytes(byteCount).toString('base64url');
}

export function makeRooms(limits: ServerLimits, now: () => number): Rooms {
  return {
    byCode: new Map(),
    makers: new Map(),
    limits,
    now,
    used: { projectBytes: 0, assetBytes: 0 },
  };
}

function readName(body: unknown): string | undefined {
  // An empty name counts as none.
  return readTrimmedText(fieldOf(body, 'name'), MOST_NAME_CHARS) || undefined;
}

function addMember(room: Room, name: string, now: () => number): Member {
  const member: Member = {
    id: makeCode(MEMBER_ID_BYTES),
    key: makeCode(KEY_BYTES),
    name,
    streams: new Set(),
    quietSince: now(),
    stepNumbers: new Map(),
    mayCall: makeRateLimit(MEMBER_CALL_RULE, now),
  };
  room.members.set(member.id, member);
  tellMembers(room);
  return member;
}

function addRoom(rooms: Rooms, room: Room): void {
  rooms.byCode.set(room.code, room);
  rooms.makers.set(room.maker.caller, room.maker);
  room.maker.roomCount += 1;
  countBytes(rooms, room, 'projectBytes', room.project.length);
}

/** Makes a room with the caller as its first member. `caller` is their caller group. */
export function makeRoom(rooms: Rooms, caller: string, body: unknown): Reply {
  const name = readName(body);
  const text = fieldOf(body, 'project');
  if (name === undefined || typeof text !== 'string' || text === '') return BAD_REQUEST;
  const project = Buffer.from(text);
  if (project.length > MOST_PROJECT_BYTES) return TOO_BIG;
  const maker = rooms.makers.get(caller) ?? {
    caller,
    roomCount: 0,
    projectBytes: 0,
    assetBytes: 0,
  };
  if (maker.roomCount >= MOST_ROOMS_A_CALLER) return TOO_MANY;
  if (rooms.byCode.size >= rooms.limits.rooms) return SERVER_FULL;
  if (!hasSpace(rooms, maker, 'projectBytes', project.length)) return SERVER_FULL;
  const room: Room = {
    code: makeCode(ROOM_CODE_BYTES),
    maker,
    members: new Map(),
    membersEvent: '',
    history: new StepHistory(),
    project,
    projectSeq: 0,
    assets: new Map(),
    assetBytes: 0,
    emptySince: rooms.now(),
  };
  addRoom(rooms, room);
  const { id, key } = addMember(room, name, rooms.now);
  return { status: 201, body: { room: room.code, member: id, key, seq: 0 } };
}

/** Lets one more person in, with the newest snapshot. Their event stream brings the steps after it. */
export function joinRoom(rooms: Rooms, room: Room, body: unknown): Reply {
  const name = readName(body);
  if (name === undefined) return BAD_REQUEST;
  if (room.members.size >= MOST_MEMBERS) return ROOM_FULL;
  const { id, key } = addMember(room, name, rooms.now);
  const project = room.project.toString();
  return { status: 200, body: { member: id, key, seq: room.projectSeq, project } };
}

// Takes the same time however much of the key is right, so the time tells a guesser nothing.
function isSameKey(sent: string, key: string): boolean {
  const sentBytes = Buffer.from(sent);
  const keyBytes = Buffer.from(key);
  return sentBytes.length === keyBytes.length && timingSafeEqual(sentBytes, keyBytes);
}

/** The room and member a call comes from, or the reply that refuses it. `sender` holds their `member` and `key`. */
export function findCaller(
  rooms: Rooms,
  roomCode: string,
  sender: unknown,
): { room: Room; member: Member } | Reply {
  const room = rooms.byCode.get(roomCode);
  if (room === undefined) return NO_ROOM;
  const id = fieldOf(sender, 'member');
  const key = fieldOf(sender, 'key');
  if (typeof id !== 'string' || typeof key !== 'string') return FORBIDDEN;
  const member = room.members.get(id);
  if (member === undefined || !isSameKey(key, member.key)) return FORBIDDEN;
  if (!member.mayCall(member.id)) return TOO_MANY;
  member.quietSince = rooms.now();
  return { room, member };
}

/** Takes a member out of their room and tells the others. */
export function removeMember(rooms: Rooms, room: Room, member: Member): void {
  room.members.delete(member.id);
  endStreams(member);
  if (room.members.size === 0) room.emptySince = rooms.now();
  tellMembers(room);
}

function endRoom(rooms: Rooms, room: Room): void {
  rooms.byCode.delete(room.code);
  countBytes(rooms, room, 'projectBytes', -(room.project.length + room.history.bytes));
  countBytes(rooms, room, 'assetBytes', -room.assetBytes);
  room.maker.roomCount -= 1;
  if (room.maker.roomCount === 0) rooms.makers.delete(room.maker.caller);
}

/** Takes out every member with no open stream and no call for a minute, and ends every room that stayed empty. */
export function sweepRooms(rooms: Rooms): void {
  const time = rooms.now();
  for (const room of rooms.byCode.values()) {
    for (const member of room.members.values()) {
      const isQuiet = member.streams.size === 0 && time - member.quietSince >= QUIET_MEMBER_MS;
      if (isQuiet) removeMember(rooms, room, member);
    }
    if (room.members.size === 0 && time - room.emptySince >= EMPTY_ROOM_MS) endRoom(rooms, room);
  }
}
