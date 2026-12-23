import { fieldOf } from '../json.ts';
import type { Reply } from '../json.ts';
import { findPass } from './passes.ts';
import { hashPassword, isHashingFull, isRightPassword } from './passwords.ts';
import { BAD_REQUEST, PASSWORD_NEEDED, SERVER_FULL } from './replies.ts';
import { TOO_MANY, WRONG_PASSWORD } from './replies.ts';
import { FEWEST_PASSWORD_CHARS, MOST_PASSWORD_CHARS } from './room-limits.ts';
import type { Entry, Room, Rooms } from './room-types.ts';

// Counts the wrong passwords of a room over all addresses.
const EVERYONE = 'everyone';

/** Reads `access` and `password` from a body, and hashes the password. Gives the reply that refuses them when they can't be used. */
export async function readEntry(rooms: Rooms, body: unknown): Promise<Entry | Reply> {
  const access = fieldOf(body, 'access');
  const password = fieldOf(body, 'password');
  if (access === 'open' || access === 'ask') {
    return password === undefined ? { access } : BAD_REQUEST;
  }
  if (access !== 'password' || typeof password !== 'string') return BAD_REQUEST;
  const isGoodLength =
    password.length >= FEWEST_PASSWORD_CHARS && password.length <= MOST_PASSWORD_CHARS;
  if (!isGoodLength) return BAD_REQUEST;
  if (isHashingFull(rooms)) return SERVER_FULL;
  return { access, passwordHash: await hashPassword(rooms, password) };
}

function hasTooManyGuesses({ wrongPasswords, allWrongPasswords }: Room, address: string): boolean {
  return wrongPasswords.hasTooMany(address) || allWrongPasswords.hasTooMany(EVERYONE);
}

/** What checking a joiner's password gave: a refusal, or the entry whose password they knew. */
export type PasswordCheck = { refusal?: Reply; provedEntry?: Entry };

/** Checks the password someone joins with, in a room that has one. A good pass needs no password. */
export async function checkPassword(
  rooms: Rooms,
  room: Room,
  body: unknown,
  callerAddress: string,
): Promise<PasswordCheck> {
  const { entry } = room;
  if (entry.access !== 'password' || findPass(room, body) !== undefined) return {};
  const sent = fieldOf(body, 'password');
  if (sent === undefined || sent === '') return { refusal: PASSWORD_NEEDED };
  if (typeof sent !== 'string') return { refusal: BAD_REQUEST };
  if (sent.length > MOST_PASSWORD_CHARS) return { refusal: WRONG_PASSWORD };
  const { wrongPasswords, allWrongPasswords } = room;
  if (hasTooManyGuesses(room, callerAddress)) return { refusal: TOO_MANY };
  if (isHashingFull(rooms)) return { refusal: SERVER_FULL };
  // Counted as wrong until it proves right, so many guesses sent at once can't slip past the limit.
  wrongPasswords.add(callerAddress);
  allWrongPasswords.add(EVERYONE);
  if (!(await isRightPassword(rooms, sent, entry.passwordHash))) return { refusal: WRONG_PASSWORD };
  wrongPasswords.takeBack(callerAddress);
  allWrongPasswords.takeBack(EVERYONE);
  return { provedEntry: entry };
}
