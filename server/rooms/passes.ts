import { createHash, timingSafeEqual } from 'node:crypto';
import { fieldOf } from '../json.ts';
import { makeSecret } from './codes.ts';
import { MOST_PASSES } from './room-limits.ts';
import type { Pass, Room } from './room-types.ts';

// A pass is 32 random bytes, so it can't be guessed from a fast hash. A password could, and has its own slow one.
function hashPass(text: string): Buffer {
  return createHash('sha256').update(text).digest();
}

function listFreePasses(room: Room): Pass[] {
  const heldPasses = new Set([...room.members.values()].map((member) => member.pass));
  return room.passes.filter((pass) => !pass.isHost && !heldPasses.has(pass));
}

// Someone who joins and leaves again and again would otherwise fill the memory with passes.
function dropOldPass(room: Room): void {
  if (room.passes.length < MOST_PASSES) return;
  const [oldest] = listFreePasses(room);
  room.passes = room.passes.filter((pass) => pass !== oldest);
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

/** Ends every pass that nobody here holds, but never the host's. Someone removed may have more passes from earlier visits. */
export function endFreePasses(room: Room): void {
  const ended = new Set(listFreePasses(room));
  room.passes = room.passes.filter((pass) => !ended.has(pass));
  const hashes = [...ended].map((pass) => pass.hash);
  room.endedPasses = [...room.endedPasses, ...hashes].slice(-MOST_PASSES);
}

/** Whether a caller sent a pass that was good here until someone was removed. */
export function hasEndedPass(room: Room, body: unknown): boolean {
  const text = fieldOf(body, 'pass');
  if (typeof text !== 'string') return false;
  const hash = hashPass(text);
  return room.endedPasses.some((ended) => timingSafeEqual(ended, hash));
}
