import { randomBytes, timingSafeEqual } from 'node:crypto';

const PUBLIC_ID_BYTES = 9;
const SECRET_BYTES = 32;

/** Random bytes as text that fits in a web address. */
export function makeCode(byteCount: number): string {
  return randomBytes(byteCount).toString('base64url');
}

/** An id others may see. */
export function makePublicId(): string {
  return makeCode(PUBLIC_ID_BYTES);
}

/** A secret for one person, too long to guess. */
export function makeSecret(): string {
  return makeCode(SECRET_BYTES);
}

/** Whether a sent key is the right one. Takes the same time however much of it is right, so the time tells a guesser nothing. */
export function isSameKey(sent: string, key: string): boolean {
  const sentBytes = Buffer.from(sent);
  const keyBytes = Buffer.from(key);
  return sentBytes.length === keyBytes.length && timingSafeEqual(sentBytes, keyBytes);
}
