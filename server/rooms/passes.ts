import { createHash, timingSafeEqual } from 'node:crypto';
import { fieldOf } from '../json.ts';
import { makeSecret } from './codes.ts';
import { MOST_PASSES } from './room-limits.ts';
import type { Pass, Room } from './room-types.ts';

// A pass is 32 random bytes, so it can't be guessed from a fast hash. A password could, and has its own slow one.
function hashPass(text: string): Buffer {
  return createHash('sha256').update(text).digest();
}

// Someone who joins and leaves again and again would otherwise fill the memory with passes.
function dropOldPass(room: Room): void {
  if (room.passes.length < MOST_PASSES) return;
  const heldPasses = new Set([...room.members.values()].map((member) => member.pass));
  const oldest = room.passes.find((pass) => !pass.isHost && !heldPasses.has(pass));
  if (oldest !== undefined) endPass(room, oldest);
}

/** Makes a new pass for a room. Only its hash is kept, so `text` must reach its owner now. */
export function addPass(room: Room, isHost: boolean): { pass: Pass; text: string } {
  const text = makeSecret();
  const pass = { hash: hashPass(text), isHost, lastColor: undefined };
  // First, so the new pass is never the one dropped.
  dropOldPass(room);
  room.passes.push(pass);
  return { pass, text };
}

/** The room's pass that a caller sent, or undefined when they sent none or it is not good here. */
export function findPass(room: Room, body: unknown): { pass: Pass; text: string } | undefined {
  const text = fieldOf(body, 'pass');
  if (typeof text !== 'string') return undefined;
  const hash = hashPass(text);
  const pass = room.passes.find((known) => timingSafeEqual(known.hash, hash));
  return pass === undefined ? undefined : { pass, text };
}

/** Makes a pass worth nothing from now on. */
export function endPass(room: Room, ended: Pass): void {
  room.passes = room.passes.filter((pass) => pass !== ended);
}
