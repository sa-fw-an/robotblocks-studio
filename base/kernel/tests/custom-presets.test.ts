import { expect, test } from 'vitest';
import {
  makeCustomPreset,
  presetFileData,
  readPreset,
  readPresetFile,
  writePresetFile,
} from '../src/index';
import type { Preset } from '../src/index';

const POEMS: Preset = {
  id: 'poems',
  name: 'Poems',
  plugins: ['logic', 'stage', 'poems', 'rhymes'],
  blocks: { logic: { hide: ['breakpoint'] } },
  settings: { app: { blockSize: 'large' } },
};

test('"A custom preset round-trips through a file": what is saved opens as the same preset', () => {
  const custom = makeCustomPreset(POEMS, { pluginsOn: [], pluginsOff: [] }, 'Year 3 Poems');

  const opened = readPresetFile(writePresetFile(custom));

  expect(opened).toEqual(custom);
});

test("a teacher's preset is the chosen preset with the user's changes on top", () => {
  const custom = makeCustomPreset(
    POEMS,
    { pluginsOn: ['story-maker'], pluginsOff: ['rhymes'] },
    'Class',
  );

  expect(custom).toEqual({
    id: 'custom-class',
    name: 'Class',
    plugins: ['logic', 'stage', 'poems', 'story-maker'],
    blocks: { logic: { hide: ['breakpoint'] } },
    settings: { app: { blockSize: 'large' } },
  });
});

test("a custom preset's id comes from its name, in any language, and never clashes with a shipped one", () => {
  const changes = { pluginsOn: [], pluginsOff: [] };

  expect(makeCustomPreset(POEMS, changes, 'Poesía de 3º!').id).toBe('custom-poesía-de-3º');
  expect(makeCustomPreset(POEMS, changes, 'poems').id).toBe('custom-poems');
  expect(makeCustomPreset(POEMS, changes, '!!!').id).toBe('custom-preset');
});

test('a preset kept as plain data, as in browser storage, reads back the same', () => {
  expect(readPreset(presetFileData(POEMS))).toEqual(POEMS);
});

test('plain data that is not a preset is refused', () => {
  expect(() => readPreset(['poems'])).toThrow('one JSON object');
});
