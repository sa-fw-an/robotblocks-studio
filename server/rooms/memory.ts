import type { Maker, Room, Rooms } from './room-types.ts';

// One caller's rooms may use a quarter of the server's memory for rooms, so no one can fill it alone.
const CALLER_SHARE = 4;

/** What rooms use memory for: projects with their steps, or files. */
type MemoryKind = 'projectBytes' | 'assetBytes';

/** Whether this many more bytes fit, both in the whole server and in what one maker's rooms may use. */
export function hasSpace(rooms: Rooms, maker: Maker, kind: MemoryKind, bytes: number): boolean {
  const most = rooms.limits[kind];
  return rooms.used[kind] + bytes <= most && maker[kind] + bytes <= most / CALLER_SHARE;
}

/** Adds to what a room's memory counts for, or takes away when `bytes` is below 0. */
export function countBytes(rooms: Rooms, room: Room, kind: MemoryKind, bytes: number): void {
  rooms.used[kind] += bytes;
  room.maker[kind] += bytes;
}
