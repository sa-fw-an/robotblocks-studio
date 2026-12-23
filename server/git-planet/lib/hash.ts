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

// Anyone can read it, so it says nothing of whose the project is: the database knows that.
/** The metaData.json each project repo keeps: its name, dates and tags. */
export function createMetaData(theme: string, projectName?: string) {
  const date = new Date().toISOString();
  return {
    projectName: projectName ?? '',
    createdAt: date,
    updatedAt: date,
    theme: theme === '' ? 'default' : theme,
  };
}
