import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { MOST_WAITING_HASHES } from './room-limits.ts';
import type { PasswordHash, Rooms } from './room-types.ts';

const SALT_BYTES = 16;
const HASH_BYTES = 32;

// The async form works on another thread, so everyone else's calls go on meanwhile.
function runScrypt(password: string, salt: Buffer): Promise<Buffer> {
  // Computers can write the same accented letter in two ways; this makes them one.
  const text = password.normalize('NFKC');
  return new Promise((resolve, reject) => {
    scrypt(text, salt, HASH_BYTES, (error, hash) => {
      if (error === null) resolve(hash);
      else reject(error);
    });
  });
}

async function countHash(rooms: Rooms, password: string, salt: Buffer): Promise<Buffer> {
  rooms.waitingHashes += 1;
  try {
    return await runScrypt(password, salt);
  } finally {
    rooms.waitingHashes -= 1;
  }
}

/** Whether so many passwords are being hashed that no more may start. */
export function isHashingFull(rooms: Rooms): boolean {
  return rooms.waitingHashes >= MOST_WAITING_HASHES;
}

/** The salted hash of a new password. The password itself is not kept. */
export async function hashPassword(rooms: Rooms, password: string): Promise<PasswordHash> {
  const salt = randomBytes(SALT_BYTES);
  return { salt, hash: await countHash(rooms, password, salt) };
}

/** Whether a sent password is the one that was hashed. */
export async function isRightPassword(
  rooms: Rooms,
  sent: string,
  { salt, hash }: PasswordHash,
): Promise<boolean> {
  return timingSafeEqual(await countHash(rooms, sent, salt), hash);
}
