import { fieldOf } from '../json.ts';
import type { Reply } from '../json.ts';
import { makeRateLimit } from '../rate-limit.ts';
import { makeShares } from '../shares.ts';
import { makeCode, makePublicId, makeSecret, isSameKey } from './codes.ts';
import { askingEventFor, closeDoor, sweepDoor } from './door.ts';
import { ENDED_EVENT, endStreams, tellMembers } from './member-streams.ts';
import { chooseColor } from './colors.ts';
import { readName } from './names.ts';
import { addPass } from './passes.ts';
import { tellPlace } from './places.ts';
import { makeRefusals } from './refusals.ts';
import { BAD_REQUEST, FORBIDDEN, NO_ROOM } from './replies.ts';
import { SERVER_FULL, TOO_BIG, TOO_MANY } from './replies.ts';
import {
  ACCESS_RULE,
  ASK_RULE,
  EMPTY_ROOM_MS,
  MEMBER_CALL_RULE,
  MOST_PROJECT_BYTES,
  MOST_ROOMS_A_CALLER,
  QUIET_MEMBER_MS,
  ROOM_WRONG_PASSWORD_RULE,
  WRONG_PASSWORD_RULE,
} from './room-limits.ts';
import type { ServerLimits } from './room-limits.ts';
import type { Entry, Maker, Member, Pass, Room, Rooms } from './room-types.ts';
import { StepHistory } from './step-history.ts';

// 16 bytes are 128 bits: far too many to guess.
const ROOM_CODE_BYTES = 16;
// One caller's rooms may use a quarter of the server's memory for rooms, so no one can fill it alone.
const CALLER_SHARE = 4;

const shareMemory = (total: number) => makeShares({ perCaller: total / CALLER_SHARE, total });

export function makeRooms(limits: ServerLimits, now: () => number): Rooms {
  return {
    byCode: new Map(),
    makers: new Map(),
    limits,
    now,
    projectMemory: shareMemory(limits.projectBytes),
    assetMemory: shareMemory(limits.assetBytes),
    waitingHashes: 0,
  };
}

/** Adds someone to a room and tells the others. */
export function addMember(room: Room, name: string, pass: Pass, now: () => number): Member {
  const color = chooseColor(room, pass);
  pass.lastColor = color;
  const member: Member = {
    id: makePublicId(),
    key: makeSecret(),
    name,
    pass,
    color,
    place: null,
    streams: new Set(),
    quietSince: now(),
    stepNumbers: new Map(),
    mayCall: makeRateLimit(MEMBER_CALL_RULE, now),
    mayChangeAccess: makeRateLimit(ACCESS_RULE, now),
  };
  room.members.set(member.id, member);
  tellMembers(room);
  return member;
}

function addRoom(rooms: Rooms, room: Room): void {
  rooms.byCode.set(room.code, room);
  rooms.makers.set(room.maker.caller, room.maker);
  room.maker.roomCount += 1;
  rooms.projectMemory.add(room.maker.caller, room.project.length);
}

function makeEmptyRoom(rooms: Rooms, maker: Maker, entry: Entry, project: Buffer): Room {
  return {
    code: makeCode(ROOM_CODE_BYTES),
    maker,
    members: new Map(),
    membersEvent: '',
    hostId: '',
    entry,
    accessCalls: 0,
    entryCall: 0,
    passes: [],
    endedPasses: [],
    wrongPasswords: makeRefusals(WRONG_PASSWORD_RULE, rooms.now),
    allWrongPasswords: makeRefusals(ROOM_WRONG_PASSWORD_RULE, rooms.now),
    waiters: new Map(),
    askingEvent: askingEventFor([]),
    mayAsk: makeRateLimit(ASK_RULE, rooms.now),
    isGatheringPlaces: false,
    hasGatheredPlaces: false,
    history: new StepHistory(),
    project,
    projectSeq: 0,
    assets: new Map(),
    assetBytes: 0,
    emptySince: rooms.now(),
  };
}

/** Makes a room with the caller as its host. `caller` is their caller group. */
export function makeRoom(rooms: Rooms, caller: string, body: unknown, entry: Entry): Reply {
  const name = readName(body);
  const text = fieldOf(body, 'project');
  if (name === undefined || typeof text !== 'string' || text === '') return BAD_REQUEST;
  const project = Buffer.from(text);
  if (project.length > MOST_PROJECT_BYTES) return TOO_BIG;
  const maker = rooms.makers.get(caller) ?? { caller, roomCount: 0 };
  if (maker.roomCount >= MOST_ROOMS_A_CALLER) return TOO_MANY;
  if (rooms.byCode.size >= rooms.limits.rooms) return SERVER_FULL;
  if (!rooms.projectMemory.hasLeft(caller, project.length)) return SERVER_FULL;
  const room = makeEmptyRoom(rooms, maker, entry, project);
  addRoom(rooms, room);
  const { pass, text: passText } = addPass(room, true);
  const { id, key } = addMember(room, name, pass, rooms.now);
  return { status: 201, body: { room: room.code, member: id, key, seq: 0, pass: passText } };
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

/** Takes a member out of their room and tells the others. `lastEvent` tells the member why. */
export function removeMember(
  rooms: Rooms,
  room: Room,
  member: Member,
  lastEvent = ENDED_EVENT,
): void {
  room.members.delete(member.id);
  endStreams(member, lastEvent);
  if (member.place !== null) tellPlace(room, member);
  if (room.members.size === 0) room.emptySince = rooms.now();
  tellMembers(room);
}

function endRoom(rooms: Rooms, room: Room): void {
  rooms.byCode.delete(room.code);
  closeDoor(room);
  const { maker } = room;
  rooms.projectMemory.add(maker.caller, -(room.project.length + room.history.bytes));
  rooms.assetMemory.add(maker.caller, -room.assetBytes);
  maker.roomCount -= 1;
  if (maker.roomCount === 0) rooms.makers.delete(maker.caller);
}

/** Takes out every member with no open stream and no call for a minute, and ends every room that stayed empty. */
export function sweepRooms(rooms: Rooms): void {
  const time = rooms.now();
  for (const room of rooms.byCode.values()) {
    for (const member of room.members.values()) {
      const isQuiet = member.streams.size === 0 && time - member.quietSince >= QUIET_MEMBER_MS;
      if (isQuiet) removeMember(rooms, room, member);
    }
    sweepDoor(room, time);
    if (room.members.size === 0 && time - room.emptySince >= EMPTY_ROOM_MS) endRoom(rooms, room);
  }
}
