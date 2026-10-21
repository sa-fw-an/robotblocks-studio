import { expect, test } from 'vitest';
import { findPluginCodeInEntry } from '../checks/entry-without-plugins';
import type { BuiltChunk } from '../checks/entry-without-plugins';

const ROOT = '/repo';

function chunk(
  fileName: string,
  moduleIds: string[],
  details: Partial<BuiltChunk> = {},
): BuiltChunk {
  return { fileName, isEntry: false, imports: [], moduleIds, ...details };
}

test('each plugin is its own file: a plugin loaded on demand is not in the entry', () => {
  const chunks = [
    chunk('index.js', [`${ROOT}/apps/studio/src/main.tsx`, `${ROOT}/plugins/logic/plugin.ts`], {
      isEntry: true,
    }),
    chunk('plugins/logic.js', [`${ROOT}/plugins/logic/main.ts`]),
  ];

  expect(findPluginCodeInEntry(chunks)).toEqual([]);
});

test('plugin code pulled into the entry is found', () => {
  const chunks = [chunk('index.js', [`${ROOT}/plugins/logic/main.ts`], { isEntry: true })];

  expect(findPluginCodeInEntry(chunks)).toEqual([`${ROOT}/plugins/logic/main.ts`]);
});

test('plugin code in a file the entry imports at start is found too', () => {
  const chunks = [
    chunk('index.js', [`${ROOT}/apps/studio/src/main.tsx`], {
      isEntry: true,
      imports: ['shared.js'],
    }),
    chunk('shared.js', [`${ROOT}/plugins/sound/blocks/play.ts`]),
  ];

  expect(findPluginCodeInEntry(chunks)).toEqual([`${ROOT}/plugins/sound/blocks/play.ts`]);
});
