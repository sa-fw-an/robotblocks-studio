import { randomBytes } from 'node:crypto';
import { hashKey } from './hash.ts';

const TOKEN_BYTES = 32;
const PLAYLIST_ID_BYTES = 12;
// Easy to read and copy by hand: no l, o, 0 or 1.
const CODE_LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';
const CODE_LENGTH = 24;

/** A new session token: 32 random bytes as text. Only its hash is kept. */
export function makeToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

/** A new playlist's id: 16 letters nobody can guess, short enough for a link. */
export function makePlaylistId(): string {
  return randomBytes(PLAYLIST_ID_BYTES).toString('base64url');
}

/** A new recovery code, like `abcd-efgh-...` in 6 groups of 4: 120 random bits. Only its hash is kept. */
export function makeRecoveryCode(): string {
  // The top 5 bits of a random byte pick one of the 32 letters.
  const letters = [...randomBytes(CODE_LENGTH)].map((byte) => CODE_LETTERS.charAt(byte >> 3));
  return letters.join('').replace(/(.{4})(?!$)/g, '$1-');
}

/** The hash of a recovery code, however its dashes, spaces and capitals were typed. The code is too random to guess, so
 * it needs no slow hash like a password. */
export function hashRecoveryCode(typed: string): string {
  return hashKey(typed.toLowerCase().replace(/[^a-z0-9]/g, ''));
}
