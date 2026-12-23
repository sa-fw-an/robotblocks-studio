import { fieldOf } from '../json.ts';
import type { Reply } from '../json.ts';
import { eventText } from '../routes/events.ts';
import { BAD_REQUEST, NO_CONTENT } from './replies.ts';
import { MOST_BLOCK_ID_CHARS, MOST_PLACE_BLOCKS, PLACES_EVERY_MS } from './room-limits.ts';
import type { Member, MemberStream, Place, Room } from './room-types.ts';
import { canWrite, write } from './stream-writes.ts';

function isBlockId(value: unknown): value is string {
  return typeof value === 'string' && value !== '' && value.length <= MOST_BLOCK_ID_CHARS;
}

// A place as a caller sends it, null for nowhere, or undefined when it has the wrong shape.
function readPlace(value: unknown): Place | null | undefined {
  if (value === null) return null;
  const x = fieldOf(value, 'x');
  const y = fieldOf(value, 'y');
  const blocks = fieldOf(value, 'blocks');
  // JSON can hold 1e999, which is read as Infinity.
  if (typeof x !== 'number' || !Number.isFinite(x)) return undefined;
  if (typeof y !== 'number' || !Number.isFinite(y)) return undefined;
  if (!Array.isArray(blocks) || blocks.length > MOST_PLACE_BLOCKS) return undefined;
  return blocks.every(isBlockId) ? { x, y, blocks } : undefined;
}

/** Sends a stream the newest place of each member who moved since it was last told. A blocked one gets them once it has caught up. */
export function sendPlaces(room: Room, stream: MemberStream): void {
  if (stream.movedMembers.size === 0 || !canWrite(stream)) return;
  const places = Object.fromEntries(
    [...stream.movedMembers].map((id) => [id, room.members.get(id)?.place ?? null]),
  );
  stream.movedMembers.clear();
  write(stream, eventText('places', { places }));
}

// Sends at once, then gathers what moves during the next moment into one event.
function sendOrGather(room: Room): void {
  if (room.isGatheringPlaces) {
    room.hasGatheredPlaces = true;
    return;
  }
  for (const member of room.members.values()) {
    for (const stream of member.streams) sendPlaces(room, stream);
  }
  room.isGatheringPlaces = true;
  room.hasGatheredPlaces = false;
  setTimeout(() => {
    room.isGatheringPlaces = false;
    if (room.hasGatheredPlaces) sendOrGather(room);
  }, PLACES_EVERY_MS).unref();
}

/** Tells the others that a member moved, or has left. */
export function tellPlace(room: Room, moved: Member): void {
  for (const member of room.members.values()) {
    if (member === moved) continue;
    for (const stream of member.streams) stream.movedMembers.add(moved.id);
  }
  sendOrGather(room);
}

/** Keeps where a member is now, in place of where they were. */
export function savePlace(room: Room, member: Member, body: unknown): Reply {
  const place = readPlace(fieldOf(body, 'place'));
  if (place === undefined) return BAD_REQUEST;
  member.place = place;
  tellPlace(room, member);
  return NO_CONTENT;
}
