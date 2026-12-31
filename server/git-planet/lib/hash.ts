import { createHash, timingSafeEqual } from 'node:crypto';

/** The SHA-256 hash of a long random secret, like a session token or an owner key, as hex. */
export function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

/** True when two texts are the same, in a time that doesn't tell how much of them matched. */
export function isSameText(first: string, second: string): boolean {
  const firstBytes = Buffer.from(first);
  const secondBytes = Buffer.from(second);
  return firstBytes.length === secondBytes.length && timingSafeEqual(firstBytes, secondBytes);
}
