import { expect, test } from 'vitest';
import { getRepoName } from '../../git-planet/lib/get-repo-name.ts';
import { createMetaData, generateKey, hashKey, isSameText } from '../../git-planet/lib/hash.ts';
import { parsePagination } from '../../git-planet/lib/pagination.ts';
import { sanitizeTopics } from '../../git-planet/lib/sanitize-topics.ts';

test('generateKey makes a new 64-letter hex key each time', () => {
  const key = generateKey();

  expect(key).toMatch(/^[0-9a-f]{64}$/);
  expect(generateKey()).not.toBe(key);
});

test('hashKey gives the SHA-256 of the key, in hex', () => {
  expect(hashKey('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
});

test('isSameText is true only for the very same text', () => {
  expect(isSameText('abc', 'abc')).toBe(true);
  expect(isSameText('abc', 'abd')).toBe(false);
  expect(isSameText('abc', 'abcd')).toBe(false);
});

test('createMetaData keeps the hash, and fills in a missing tag and maker', () => {
  const meta = createMetaData('hash', '', 'My song');

  expect(meta).toMatchObject({
    projectName: 'My song',
    theme: 'default',
    originalCreator: 'anonymous',
    hashedKey: 'hash',
  });
  expect(meta.createdAt).toBe(meta.updatedAt);
});

test('getRepoName gives the last part of a repo address', () => {
  expect(getRepoName('https://github.com/test-org/my-song')).toBe('my-song');
  expect(getRepoName('my-song')).toBe('my-song');
  expect(getRepoName('https://github.com/test-org/my-song.git')).toBe('my-song');
});

test('sanitizeTopics makes tags into GitHub topics and drops the ones that cannot be', () => {
  expect(sanitizeTopics(['Hip Hop!', ' Jazz ', '---', '', 'a'.repeat(60)])).toEqual([
    'hip-hop',
    'jazz',
    'a'.repeat(50),
  ]);
});

test('parsePagination gives page 1 of 24 by default, and at most 50 a page', () => {
  expect(parsePagination(undefined, undefined)).toEqual({ page: 1, limit: 24, offset: 0 });
  expect(parsePagination('3', '100')).toEqual({ page: 3, limit: 50, offset: 100 });
  expect(parsePagination('-1', 'ten')).toEqual({ page: 1, limit: 24, offset: 0 });
});
