import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

// 32 random bytes can't be guessed. The id only needs to be unique, so it is shorter.
const OWNER_KEY_BYTES = 32;
const PROJECT_ID_BYTES = 9;

/** A new id for a shared project, safe to put in an address, like `q3Xr0b_Zk1sA`. */
export function makeProjectId(): string {
  return randomBytes(PROJECT_ID_BYTES).toString('base64url');
}

/** A new secret owner key. Only the person who published gets it; the server keeps only its hash. */
export function makeOwnerKey(): string {
  return randomBytes(OWNER_KEY_BYTES).toString('base64url');
}

/** The SHA-256 hash of a text, as hex. Used for owner keys and for who reported, so neither is kept as it is. */
export function hashText(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

/** True when the text is the secret. It takes the same time either way, so a caller can't guess the secret a bit at a time. */
export function isSameSecret(text: string, secretHash: string): boolean {
  return timingSafeEqual(Buffer.from(hashText(text)), Buffer.from(secretHash));
}
