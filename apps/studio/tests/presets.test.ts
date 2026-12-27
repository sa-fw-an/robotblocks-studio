import { readFileSync } from 'node:fs';
import { listPalettes, makeFindText } from '@rbs/app';
import { choosePlugins, isBlockShown, keepPluginsOff, readPresetFile } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { DEFAULT_PRESET_ID, findPreset } from '../src/presets/shipped-presets';
import { startTestBase } from './test-base';

const SHIPPED_PRESETS = ['starter', 'music', 'art', 'studio'];
const CATALOG_NAMES = catalog.map((entry) => entry.info.name);

function readShippedFile(id: string): string {
  return readFileSync(new URL(`../../../presets/${id}.json`, import.meta.url), 'utf8');
}

// Every plugin the set needs, found by walking `needs` in the catalog.
function withNeeds(chosen: readonly string[]): string[] {
  const set = new Set(chosen);
  for (const name of set) {
    const info = catalog.find((entry) => entry.info.name === name)?.info;
    for (const need of info?.needs ?? []) set.add(need);
  }
  return [...set];
}

test.each(SHIPPED_PRESETS)('the shipped %s preset file has its own id', (id) => {
  expect(readPresetFile(readShippedFile(id)).id).toBe(id);
});

test.each(SHIPPED_PRESETS)('the shipped %s preset picks only plugins in the catalog', (id) => {
  const preset = readPresetFile(readShippedFile(id));
  expect(preset.plugins.filter((plugin) => !CATALOG_NAMES.includes(plugin))).toEqual([]);
});

test('the picker starts on Music, which Skip and a preset that is gone give too', () => {
  expect(DEFAULT_PRESET_ID).toBe('music');
  expect(findPreset('gone', []).id).toBe('music');
});

test('the Studio preset picks exactly the plugins in the catalog', () => {
  const studio = readPresetFile(readShippedFile('studio'));
  expect(studio.plugins.toSorted()).toEqual(CATALOG_NAMES.toSorted());
  expect(studio.blocks).toEqual({});
});

test.each(SHIPPED_PRESETS)(
  'the shipped %s preset never gives a plugin both only and hide',
  (id) => {
    // JSON.parse only ever makes plain values.
    const file = JSON.parse(readShippedFile(id)) as PlainValue;
    const blocks = isPlainObject(file) && isPlainObject(file.blocks) ? file.blocks : {};
    const both = Object.values(blocks).filter(
      (choice) => isPlainObject(choice) && 'only' in choice && 'hide' in choice,
    );
    expect(both).toEqual([]);
  },
);

test.each(SHIPPED_PRESETS)(
  'every block the shipped %s preset names is a real block',
  async (id) => {
    const preset = readPresetFile(readShippedFile(id));
    for (const [plugin, choice] of Object.entries(preset.blocks)) {
      const contents = await catalog.find((entry) => entry.info.name === plugin)?.load();
      const names = (contents?.blocks ?? []).map((block) => block.name);
      const listed = 'only' in choice ? choice.only : choice.hide;
      expect(listed.filter((name) => !names.includes(name))).toEqual([]);
    }
  },
);

test("Music's palettes hide its advanced blocks, which still load", async () => {
  const music = readPresetFile(readShippedFile('music'));
  const base = await startTestBase(music.plugins);
  const groups = listPalettes(base.kernel, makeFindText({}, {}), (name) =>
    isBlockShown(music, name),
  );
  const shown = groups.flatMap((group) =>
    group.palettes.flatMap((palette) => palette.entries.map((entry) => entry.fullName)),
  );

  expect(shown).toContain('music.note');
  expect(shown).not.toContain('music.set-temperament');
  expect(shown).not.toContain('music.free-time');
  expect(base.kernel.registry.blocks.has('music.free-time')).toBe(true);
});

test('Music, the preset for most people, has the core tools and the simple exports', async () => {
  const music = readPresetFile(readShippedFile('music'));
  const base = await startTestBase(music.plugins);

  expect(base.kernel.turnedOff).toEqual([]);
  // Everything it needs is listed too, so a preset saved from it is whole.
  expect(withNeeds(music.plugins).toSorted()).toEqual(music.plugins.toSorted());
  expect([...base.kernel.registry.tools.keys()].toSorted()).toEqual([
    'groove.groove',
    'hum.tune',
    'lessons.lessons',
    'mixer.mixer',
    'music-keyboard.keys',
    'phrase-maker.grid',
    'play-along.play-along',
    'rhythm-maker.ruler',
    'save-points.list',
    'sing-along.words',
    'song-timeline.timeline',
    'tempo-tool.tempo',
  ]);
  expect([...base.kernel.registry.exporters.keys()].toSorted()).toEqual([
    'export-midi.midi',
    'export-wav.wav',
  ]);
});

test('someone who turned Drums off in Music keeps it off, though a tool of Music needs it', () => {
  const music = readPresetFile(readShippedFile('music'));
  const infos = catalog.map((entry) => entry.info);
  const changes = keepPluginsOff(infos, music, { pluginsOn: ['status'], pluginsOff: ['drums'] });

  const plugins = withNeeds(choosePlugins(music, changes));

  expect(plugins).not.toContain('drums');
  expect(plugins).toEqual(expect.arrayContaining(['status', 'phrase-maker', 'tempo-tool']));
});

test('Art stays sound-free', () => {
  const art = readPresetFile(readShippedFile('art'));
  expect(withNeeds(art.plugins)).not.toContain('sound');
});
