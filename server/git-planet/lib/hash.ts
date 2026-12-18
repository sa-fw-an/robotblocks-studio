import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const KEY_BYTES = 32;

/** A new secret owner key, as 64 hex letters. Only its hash is kept. */
export function generateKey(): string {
  return randomBytes(KEY_BYTES).toString('hex');
}

/** The SHA-256 hash of an owner key, as hex. */
export function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

/** True when two texts are the same, in a time that doesn't tell how much of them matched. */
export function isSameText(first: string, second: string): boolean {
  const firstBytes = Buffer.from(first);
  const secondBytes = Buffer.from(second);
  return firstBytes.length === secondBytes.length && timingSafeEqual(firstBytes, secondBytes);
}

/** The metaData.json each project repo keeps: its name, dates, tags and the hash of its owner key. */
export function createMetaData(
  hash: string,
  theme: string,
  projectName?: string,
  creatorName?: string,
) {
  const date = new Date().toISOString();
  return {
    projectName: projectName ?? '',
    createdAt: date,
    updatedAt: date,
    theme: theme === '' ? 'default' : theme,
    originalCreator: creatorName === undefined || creatorName === '' ? 'anonymous' : creatorName,
    hashedKey: hash,
  };
}
