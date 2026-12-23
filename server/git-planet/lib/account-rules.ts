import { readFileSync } from 'node:fs';

const USERNAME = /^[a-z0-9][a-z0-9_-]{2,19}$/;
// Names that would look like whoever runs Planet, or like no one.
const RESERVED = new Set(
  `admin administrator anonymous guest help helper mod moderator nobody null official owner planet
  robotblocks robotblocks-studio root staff support system teacher team undefined`.split(/\s+/),
);
// Longer than any name can be. The rest of a very long one is not kept in memory.
const MOST_TYPED_CHARS = 40;
const LEAST_PASSWORD_CHARS = 8;
const MOST_PASSWORD_CHARS = 200;
const ONLY_DIGITS = /^\d+$/;
const ONE_LETTER_AGAIN = /^(.)\1*$/u;

const easyPasswords = new Set(
  readFileSync(new URL('./easy-passwords.txt', import.meta.url), 'utf8').split('\n'),
);

/** The way a username is kept: without spaces around it, and in small letters, so `Ana` and `ana` are one. */
export function toUsername(typed: string): string {
  return typed.trim().slice(0, MOST_TYPED_CHARS).toLowerCase();
}

/** What is wrong with a new username, as a code for the app, or undefined when it is fine. */
export function problemInUsername(username: string): string | undefined {
  if (!USERNAME.test(username)) return 'bad-username';
  return RESERVED.has(username) ? 'username-taken' : undefined;
}

/** What is wrong with a new password, as a code for the app, or undefined when it is fine. */
export function problemInPassword(password: string, username: string): string | undefined {
  const length = Array.from(password).length;
  if (length < LEAST_PASSWORD_CHARS) return 'short-password';
  if (length > MOST_PASSWORD_CHARS) return 'long-password';
  const small = password.toLowerCase();
  const isEasy =
    small === username ||
    ONLY_DIGITS.test(small) ||
    ONE_LETTER_AGAIN.test(small) ||
    easyPasswords.has(small);
  return isEasy ? 'easy-password' : undefined;
}
