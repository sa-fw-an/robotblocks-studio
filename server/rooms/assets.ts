import { createHash } from 'node:crypto';
import { fieldOf, NOT_FOUND } from '../json.ts';
import type { Reply } from '../json.ts';
import { countBytes, hasSpace } from './memory.ts';
import { BAD_REQUEST, DONE, SERVER_FULL, TOO_BIG } from './replies.ts';
import { MOST_ASSET_BYTES, MOST_ROOM_ASSET_BYTES, MOST_ROOM_ASSETS } from './room-limits.ts';
import type { Room, Rooms } from './room-types.ts';

// The same content hash the app keeps for a project's files: SHA-256 as hex text.
function hashBytes(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Keeps a sound or picture of the room's project, once its bytes match its hash. */
export function addAsset(rooms: Rooms, room: Room, body: unknown): Reply {
  const hash = fieldOf(body, 'hash');
  const data = fieldOf(body, 'data');
  if (typeof hash !== 'string' || typeof data !== 'string') return BAD_REQUEST;
  const bytes = Buffer.from(data, 'base64');
  if (bytes.length > MOST_ASSET_BYTES) return TOO_BIG;
  if (hashBytes(bytes) !== hash) return BAD_REQUEST;
  if (room.assets.has(hash)) return DONE;
  const isRoomFull = room.assetBytes + bytes.length > MOST_ROOM_ASSET_BYTES;
  if (isRoomFull || room.assets.size >= MOST_ROOM_ASSETS) return TOO_BIG;
  if (!hasSpace(rooms, room.maker, 'assetBytes', bytes.length)) return SERVER_FULL;
  room.assets.set(hash, bytes);
  room.assetBytes += bytes.length;
  countBytes(rooms, room, 'assetBytes', bytes.length);
  return DONE;
}

/** A file of the room as base64, or not found when nobody has sent it yet. */
export function readAsset(room: Room, hash: string): Reply {
  const bytes = room.assets.get(hash);
  if (bytes === undefined) return NOT_FOUND;
  return { status: 200, body: { data: bytes.toString('base64') } };
}
