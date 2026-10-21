import { matchesGlob } from 'node:path';
import { expect, test } from 'vitest';
import { BUILD_FILE_PATTERNS, MEDIA_FILE } from '../checks/build-files';

const MEDIA_NAMES = ['bell.wav', 'drum.mp3', 'wave.ogg', 'voice.m4a', 'harp.flac', 'cat.png'];

function isInBuildList(path: string): boolean {
  return BUILD_FILE_PATTERNS.some((pattern) => matchesGlob(path, pattern));
}

test('every sound and picture the build writes is in the service worker build list', () => {
  for (const name of MEDIA_NAMES) {
    expect(MEDIA_FILE.test(name)).toBe(true);
    expect(isInBuildList(`assets/media/${name.replace('.', '-a1b2.')}`)).toBe(true);
  }
});

test('plugin code and the shell are in the build list too', () => {
  expect(isInBuildList('assets/plugins/logic-a1b2.js')).toBe(true);
  expect(isInBuildList('index.html')).toBe(true);
});
