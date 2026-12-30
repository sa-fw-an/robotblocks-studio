import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { isPlainObject } from '@rbs/plugin-api';
import type { BlockDefinition, PlainObject, PlainValue, PluginContents } from '@rbs/plugin-api';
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

type Plugin = (typeof plugins)[number];

function hasWords({ english }: Plugin, path: string[]): boolean {
  let words: PlainValue | undefined = english;
  for (const key of path) words = isPlainObject(words) ? words[key] : undefined;
  return words !== undefined;
}

// What a rule finds wrong in every plugin, each with its plugin's name, so one test names them all.
function findWrong(findNames: (plugin: Plugin) => string[]): string[] {
  return plugins.flatMap((plugin) => findNames(plugin).map((name) => `${plugin.name}: ${name}`));
}

function pathsWithNoWords(plugin: Plugin, listPaths: (block: BlockDefinition) => string[][]) {
  return plugin.blocks
    .flatMap(listPaths)
    .filter((path) => !hasWords(plugin, path))
    .map((path) => path.join('.'));
}

test('each main.ts lists every block file, each under its own name', () => {
  const listed = plugins.map(({ name, blocks }) => [
    name,
    blocks.map((block) => block.name).sort(),
  ]);
  const files = plugins.map(({ name }) => [
    name,
    listBlockFiles(name)
      .map((file) => file.replace('.ts', ''))
      .sort(),
  ]);

  expect(listed).toEqual(files);
});

test('block, slot and mouth names use a-z, 0-9 and dashes', () => {
  const wrongNames = ({ blocks }: Plugin) =>
    blocks
      .flatMap((block) => [block.name, ...Object.keys(block.slots ?? {}), ...mouthsOf(block)])
      .filter((name) => !NAME_RULE.test(name));

  expect(findWrong(wrongNames)).toEqual([]);
});

test('every block has an English label and help, and slot names', () => {
  const pathsOf = ({ name, slots }: BlockDefinition) => [
    [name, 'label'],
    [name, 'help'],
    ...Object.keys(slots ?? {}).map((slot) => [name, 'slots', slot]),
  ];

  expect(findWrong((plugin) => pathsWithNoWords(plugin, pathsOf))).toEqual([]);
});

test('every dropdown choice has English words', () => {
  const pathsOf = ({ name, slots }: BlockDefinition) =>
    Object.values(slots ?? {})
      .flatMap(({ options }) => (Array.isArray(options) ? options.map(String) : []))
      .filter((option) => !NOTE_NAME.test(option))
      .map((option) => [name, 'options', option]);

  expect(findWrong((plugin) => pathsWithNoWords(plugin, pathsOf))).toEqual([]);
});

test('every palette has a colour and an English name', () => {
  const wrongPalettes = (plugin: Plugin) =>
    (plugin.contents.palettes ?? [])
      .filter(
        ({ name, color }) =>
          plugin.colors?.[color] === undefined || !hasWords(plugin, ['palettes', name]),
      )
      .map(({ name }) => name);

  expect(findWrong(wrongPalettes)).toEqual([]);
  for (const { contents, colors } of plugins) expect(contents.colors).toBe(colors);
});

test('every block sits in a palette its plugin, or the plugin it names, adds', () => {
  const palettes = plugins.flatMap(({ name, contents }) =>
    (contents.palettes ?? []).map((palette) => `${name}.${palette.name}`),
  );
  const lostBlocks = ({ name, blocks }: Plugin) =>
    blocks
      .filter(({ palette }) => {
        return !palettes.includes(palette.includes('.') ? palette : `${name}.${palette}`);
      })
      .map((block) => block.name);

  expect(findWrong(lostBlocks)).toEqual([]);
});

// The Statistics tool has words for each area of its skills chart. `none` leaves a palette out on purpose.
test('every palette names an area of the skills chart, or none', () => {
  const statistics = plugins.find(({ name }) => name === 'statistics')?.english.rubric;
  const areas = isPlainObject(statistics) ? statistics.areas : undefined;
  const known = ['none', ...Object.keys(areas ?? {})];
  const wrongPalettes = ({ contents }: Plugin) =>
    (contents.palettes ?? [])
      .filter(({ area }) => area === undefined || !known.includes(area))
      .map(({ name }) => name);

  expect(findWrong(wrongPalettes)).toEqual([]);
});

// A code the plugin has no words for uses the base's own, like `needsNumber`.
test('every error code has English words, and none is unused', () => {
  const baseCodes = Object.keys(baseEnglish.editor.errors);
  const wrongCodes = ({ name, english }: Plugin) => {
    const used = findErrorCodes(name);
    const own = Object.keys(english.errors ?? {});
    const isKnown = (code: string) => own.includes(code) || baseCodes.includes(code);
    return [
      ...used.filter((code) => !isKnown(code)),
      ...own.filter((code) => !used.includes(code)),
    ];
  };

  expect(findWrong(wrongCodes)).toEqual([]);
});

test('every fraction slot has quick picks, or its picker opens as an empty wheel', () => {
  const emptySlots = ({ blocks }: Plugin) =>
    blocks.flatMap(({ name, slots }) =>
      Object.entries(slots ?? {})
        .filter(([, slot]) => slot.type === 'fraction' && (slot.quickPicks ?? []).length === 0)
        .map(([slot]) => `${name} ${slot}`),
    );

  expect(findWrong(emptySlots)).toEqual([]);
});
