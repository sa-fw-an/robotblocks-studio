import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { SLIDES } from '../../../plugins/tour/slides';
import { catalog } from '../src/catalog';

// The app and the server may not import each other, so these tests read the code of both as text.
const ROOT = new URL('../../../', import.meta.url);

function readCode(path: string): string {
  return readFileSync(new URL(path, ROOT), 'utf8');
}

// The number a file gives a constant, like 150000 for `const MOST_PICTURE_CHARS = 150_000;`.
function numberIn(path: string, name: string): number {
  const digits = new RegExp(`const ${name} = ([\\d_]+);`).exec(readCode(path))?.[1];
  if (digits === undefined) throw new Error(`${path} has no number called ${name}`);
  return Number(digits.replaceAll('_', ''));
}

const ROOM_LIMITS = 'server/rooms/room-limits.ts';
const ACCESS_CHOICE = 'plugins/rooms/tools/access-choice.tsx';
const ACCOUNT_RULES = 'server/git-planet/lib/account-rules.ts';
const PASSWORD_BOX = 'plugins/planet/tools/password-box.tsx';

const SAME_LIMITS = [
  [ACCESS_CHOICE, 'FEWEST_PASSWORD_LETTERS', ROOM_LIMITS, 'FEWEST_PASSWORD_CHARS'],
  [ACCESS_CHOICE, 'MOST_PASSWORD_LETTERS', ROOM_LIMITS, 'MOST_PASSWORD_CHARS'],
  ['plugins/rooms/tools/out-of-room.tsx', 'LONGEST_NAME', ROOM_LIMITS, 'MOST_NAME_CHARS'],
  ['plugins/rooms/send-steps.ts', 'MOST_STEPS_A_CALL', ROOM_LIMITS, 'MOST_STEPS_A_CALL'],
  [PASSWORD_BOX, 'LEAST_PASSWORD_CHARS', ACCOUNT_RULES, 'LEAST_PASSWORD_CHARS'],
  [PASSWORD_BOX, 'MOST_PASSWORD_CHARS', ACCOUNT_RULES, 'MOST_PASSWORD_CHARS'],
  [
    'plugins/planet/tools/project-dialog.tsx',
    'MOST_DESCRIPTION_CHARS',
    'server/git-planet/lib/github-limits.ts',
    'MOST_DESCRIPTION_CHARS',
  ],
  [
    'plugins/planet/thumbnail.ts',
    'MOST_THUMBNAIL_CHARS',
    'server/git-planet/lib/picture-check.ts',
    'MOST_PICTURE_CHARS',
  ],
] as const;

test("the app keeps names, passwords, pictures and steps at the server's own limits", () => {
  for (const [appFile, appName, serverFile, serverName] of SAME_LIMITS) {
    expect(numberIn(appFile, appName), `${appFile} ${appName}`).toBe(
      numberIn(serverFile, serverName),
    );
  }
});

function listServerFeatures(): string[] {
  const files = readdirSync(new URL('server/routes/', ROOT));
  return files.flatMap((file) => {
    const name = /^ {2}name: '([\w-]+)',$/m.exec(readCode(`server/routes/${file}`))?.[1];
    return name === undefined ? [] : [name];
  });
}

test('each server feature a plugin or a tour slide waits for is one the server has', () => {
  const plugins = catalog.map(({ info }) => info);
  const waitedFor = [...plugins, ...SLIDES].flatMap(({ serverFeature }) => serverFeature ?? []);

  expect(waitedFor).not.toEqual([]);
  expect(listServerFeatures()).toEqual(expect.arrayContaining(waitedFor));
});
