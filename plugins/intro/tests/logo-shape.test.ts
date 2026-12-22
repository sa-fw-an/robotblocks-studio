import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ICON } from '../colors';
import { NOTE_PATH, PLAY_BLOCK_PATH, PLAY_SIGN_PATH, START_PATH } from '../film/logo-shape';

// The film copies the icon, because a plugin may not import the app's files.
const iconFile = readFileSync(
  new URL('../../../apps/studio/public/favicon.svg', import.meta.url),
  'utf8',
);

test("the film's 3D logo has the same shapes as the app's icon file", () => {
  for (const path of [START_PATH, PLAY_BLOCK_PATH, PLAY_SIGN_PATH, NOTE_PATH])
    expect(iconFile).toContain(`d="${path}"`);
});

test("the film's 3D logo has the same colours as the app's icon file", () => {
  for (const { fill } of Object.values(ICON)) expect(iconFile).toContain(`fill="${fill}"`);
});
