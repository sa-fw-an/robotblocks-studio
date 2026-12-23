import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { BlockDefinition, PlainObject, PluginContents } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import baseEnglish from '../../../base/app/text/en.json' with { type: 'json' };
import { catalog } from '../src/catalog';

const ENGLISH = import.meta.glob<PlainObject>('../../../plugins/*/text/en.json', {
  eager: true,
  import: 'default',
});
const COLORS = import.meta.glob<PluginContents['colors']>('../../../plugins/*/colors.ts', {
  eager: true,
  import: 'default',
});
const PLUGINS_FOLDER = new URL('../../../plugins/', import.meta.url);
// Note names like `C#` are the same in every language, so they need no words.
const NOTE_NAME = /^[A-G]#?$/;
const NAME_RULE = /^[a-z][a-z0-9-]*$/;
// A block fails with `ctx.fail('code')`; a service hands it a code as `failCode: 'code'`.
const ERROR_CODE = /(?:ctx\.fail\(|failCode: )'([A-Za-z]+)'/g;

function listBlockFiles(plugin: string): string[] {
  const folder = new URL(`${plugin}/blocks/`, PLUGINS_FOLDER);
  return existsSync(folder) ? readdirSync(folder) : [];
}

function findErrorCodes(plugin: string): string[] {
  const folder = new URL(`${plugin}/`, PLUGINS_FOLDER);
  const rootFiles = readdirSync(folder).filter((file) => file.endsWith('.ts'));
  const blockFiles = listBlockFiles(plugin).map((file) => `blocks/${file}`);
  return [...rootFiles, ...blockFiles].flatMap((file) => {
    const code = readFileSync(new URL(file, folder), 'utf8');
    return [...code.matchAll(ERROR_CODE)].map((found) => found[1] ?? '');
  });
}

const plugins = await Promise.all(
  catalog.map(async (entry) => {
    const { name } = entry.info;
    const contents = await entry.load();
    const folder = `../../../plugins/${name}`;
    return {
      name,
      contents,
      blocks: contents.blocks ?? [],
      english: ENGLISH[`${folder}/text/en.json`] ?? {},
      colors: COLORS[`${folder}/colors.ts`],
    };
  }),
);

function mouthsOf(block: BlockDefinition): readonly string[] {
  return 'mouths' in block ? (block.mouths ?? []) : [];
}

test.each(plugins)('$name: main.ts lists every block file, each under its own name', (plugin) => {
  const fileNames = listBlockFiles(plugin.name).map((file) => file.replace('.ts', ''));

  expect(plugin.blocks.map((block) => block.name).sort()).toEqual(fileNames.sort());
});

test.each(plugins)('$name: block, slot and mouth names use a-z, 0-9 and dashes', ({ blocks }) => {
  for (const block of blocks) {
    for (const name of [block.name, ...Object.keys(block.slots ?? {}), ...mouthsOf(block)]) {
      expect(name).toMatch(NAME_RULE);
    }
  }
});

test.each(plugins)('$name: every block has an English label and help, and slot names', (plugin) => {
  for (const block of plugin.blocks) {
    expect(plugin.english).toHaveProperty([block.name, 'label']);
    expect(plugin.english).toHaveProperty([block.name, 'help']);
    for (const slot of Object.keys(block.slots ?? {})) {
      expect(plugin.english).toHaveProperty([block.name, 'slots', slot]);
    }
  }
});

test.each(plugins)('$name: every dropdown choice has English words', ({ blocks, english }) => {
  for (const block of blocks) {
    for (const slot of Object.values(block.slots ?? {})) {
      if (!Array.isArray(slot.options)) continue;
      for (const option of slot.options.filter((id) => !NOTE_NAME.test(String(id)))) {
        expect(english).toHaveProperty([block.name, 'options', option]);
      }
    }
  }
});

test.each(plugins)('$name: every palette has a colour and an English name', (plugin) => {
  for (const palette of plugin.contents.palettes ?? []) {
    expect(plugin.colors).toHaveProperty(palette.color);
    expect(plugin.english).toHaveProperty(['palettes', palette.name]);
  }
  expect(plugin.contents.colors).toBe(plugin.colors);
});

// A code the plugin has no words for uses the base's own, like `needsNumber`.
test.each(plugins)('$name: every error code has English words, and none is unused', (plugin) => {
  const codes = findErrorCodes(plugin.name);
  const pluginCodes = Object.keys(plugin.english.errors ?? {});
  const baseCodes = Object.keys(baseEnglish.editor.errors);

  expect([...pluginCodes, ...baseCodes]).toEqual(expect.arrayContaining(codes));
  expect(codes).toEqual(expect.arrayContaining(pluginCodes));
});
