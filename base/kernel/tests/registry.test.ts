import { definePlugin } from '@rbs/plugin-api';
import type { PluginContents } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Registry } from '../src/index';
import { makePlugin, startTestPlugins } from './test-plugins';

type ContributionCase = {
  contribution: keyof Registry;
  contents: PluginContents;
  addedName: string;
};

const CONTRIBUTIONS: ContributionCase[] = [
  {
    contribution: 'blocks',
    contents: { blocks: [{ name: 'wave', palette: 'waves', shape: 'command' }] },
    addedName: 'sea.wave',
  },
  {
    contribution: 'palettes',
    contents: { palettes: [{ name: 'waves', color: 'waves' }] },
    addedName: 'sea.waves',
  },
  {
    contribution: 'templates',
    contents: { templates: [{ name: 'big-wave', palette: 'waves', block: { name: 'sea.wave' } }] },
    addedName: 'sea.big-wave',
  },
  {
    contribution: 'projectTemplates',
    contents: { projectTemplates: () => [{ name: 'sea.wave' }] },
    addedName: 'sea',
  },
  { contribution: 'colors', contents: { colors: { waves: 'blue' } }, addedName: 'sea.waves' },
  {
    contribution: 'slotTypes',
    contents: {
      slotTypes: [{ name: 'depth', holds: 'number', toText: String, fromText: Number }],
    },
    addedName: 'sea.depth',
  },
  {
    contribution: 'services',
    contents: definePlugin({
      start(api) {
        api.services.provide('sea', {});
      },
    }),
    addedName: 'sea',
  },
  {
    contribution: 'pieces',
    contents: {
      pieces: [
        { name: 'tide', space: 'status.bar', order: 50, label: 'sea.tide', view: () => null },
      ],
    },
    addedName: 'sea.tide',
  },
  {
    contribution: 'tools',
    contents: {
      tools: [{ name: 'net', title: 'sea.net', view: () => null, minWidth: 200, minHeight: 100 }],
    },
    addedName: 'sea.net',
  },
  {
    contribution: 'toolGroups',
    contents: { toolGroups: [{ name: 'make', title: 'sea.groups.make' }] },
    addedName: 'sea.make',
  },
  {
    contribution: 'exporters',
    contents: {
      exporters: [
        {
          name: 'map',
          label: 'sea.map',
          extension: 'txt',
          mimeType: 'text/plain',
          run: () => Promise.resolve(''),
        },
      ],
    },
    addedName: 'sea.map',
  },
  {
    contribution: 'settings',
    contents: {
      settings: [
        { name: 'salty', label: 'sea.salty', scope: 'user', type: 'yes-no', default: true },
      ],
    },
    addedName: 'sea.salty',
  },
  {
    contribution: 'projectMenuItems',
    contents: {
      projectMenuItems: [
        { name: 'dive', label: 'sea.dive', help: 'sea.diveHelp', act: () => undefined },
      ],
    },
    addedName: 'sea.dive',
  },
  {
    contribution: 'helpPages',
    contents: { helpPages: [{ name: 'sailing', words: 'sea.sailing', parts: [] }] },
    addedName: 'sea.sailing',
  },
  { contribution: 'privacy', contents: { privacy: 'sea.privacy' }, addedName: 'sea' },
  {
    contribution: 'blockMenuItems',
    contents: {
      blockMenuItems: [
        {
          name: 'calm',
          block: 'sea.wave',
          label: 'sea.calm',
          act: () => ({ label: 'sea.calm', source: 'user', changes: [], focus: [] }),
        },
      ],
    },
    addedName: 'sea.calm',
  },
  {
    contribution: 'shortcuts',
    contents: {
      shortcuts: [{ name: 'splash', keys: 'Alt+W', text: 'sea.splash', run: () => undefined }],
    },
    addedName: 'sea.splash',
  },
];

test.each(CONTRIBUTIONS)(
  '$contribution are added as $addedName, and fully removed on stop',
  async ({ contribution, contents, addedName }) => {
    const kernel = await startTestPlugins([makePlugin('sea', { contents })], ['sea']);
    expect(kernel.registry[contribution].has(addedName)).toBe(true);

    kernel.stopPlugins();

    expect(kernel.registry[contribution].size).toBe(0);
  },
);

test('two plugins can each add a block with the same short name', async () => {
  const wave = { name: 'wave', palette: 'waves', shape: 'command' } as const;
  const catalog = [
    makePlugin('sea', { contents: { blocks: [wave] } }),
    makePlugin('seaside', { contents: { blocks: [wave] } }),
  ];
  const kernel = await startTestPlugins(catalog, ['sea', 'seaside']);

  expect([...kernel.registry.blocks.keys()]).toEqual(['sea.wave', 'seaside.wave']);
});

test('a plugin that adds two blocks with one name is switched off', async () => {
  const wave = { name: 'wave', palette: 'waves', shape: 'command' } as const;
  const catalog = [makePlugin('sea', { contents: { blocks: [wave, wave] } })];

  const kernel = await startTestPlugins(catalog, ['sea']);

  expect(kernel.turnedOff[0]?.reason).toBe('crashed');
  expect(kernel.registry.blocks.size).toBe(0);
});

test("a block may sit in a palette of a plugin it needs, like a tool block in the tools' palette", async () => {
  const toolBlock = { name: 'net-maker', palette: 'sea.waves', shape: 'command' } as const;
  const catalog = [
    makePlugin('sea'),
    makePlugin('net', { needs: ['sea'], contents: { blocks: [toolBlock] } }),
  ];

  const kernel = await startTestPlugins(catalog, ['sea', 'net']);

  expect(kernel.registry.blocks.get('net.net-maker')).toBe(toolBlock);
});

test("a block in the palette of a plugin it doesn't need is switched off with its plugin", async () => {
  const strayBlock = { name: 'net-maker', palette: 'sea.waves', shape: 'command' } as const;
  const catalog = [makePlugin('sea'), makePlugin('net', { contents: { blocks: [strayBlock] } })];

  const kernel = await startTestPlugins(catalog, ['sea', 'net']);

  expect(kernel.turnedOff).toMatchObject([{ plugin: 'net', reason: 'crashed' }]);
});

test('a template may use blocks of a plugin it needs, and sit in its palette', async () => {
  const template = {
    name: 'net-in-wave',
    palette: 'sea.waves',
    block: { name: 'sea.wave', inside: { do: [{ name: 'net.net' }] } },
  };
  const catalog = [
    makePlugin('sea'),
    makePlugin('net', { needs: ['sea'], contents: { templates: [template] } }),
  ];

  const kernel = await startTestPlugins(catalog, ['sea', 'net']);

  expect(kernel.registry.templates.get('net.net-in-wave')).toBe(template);
});

const WAVE_IN_NET = {
  name: 'wave-in-net',
  palette: 'nets',
  block: { name: 'net.net', inside: { do: [{ name: 'sea.wave' }] } },
};

test.each([
  { chosen: ['sea', 'net'], when: 'on' },
  { chosen: ['net'], when: 'off' },
])('a template may use blocks of an optional need that is $when', async ({ chosen }) => {
  const contents = { templates: [WAVE_IN_NET] };
  const catalog = [makePlugin('sea'), makePlugin('net', { optionalNeeds: ['sea'], contents })];

  const kernel = await startTestPlugins(catalog, chosen);

  expect(kernel.turnedOff).toEqual([]);
  expect(kernel.registry.templates.get('net.wave-in-net')).toBe(WAVE_IN_NET);
});

test("a template can't sit in the palette of an optional need", async () => {
  const template = { name: 'big-net', palette: 'sea.waves', block: { name: 'net.net' } };
  const contents = { templates: [template] };
  const catalog = [makePlugin('sea'), makePlugin('net', { optionalNeeds: ['sea'], contents })];

  const kernel = await startTestPlugins(catalog, ['sea', 'net']);

  expect(kernel.turnedOff).toMatchObject([{ plugin: 'net', reason: 'crashed' }]);
});

test.each([
  ['inside it', WAVE_IN_NET],
  [
    'plugged into it',
    { ...WAVE_IN_NET, block: { name: 'net.net', plugged: { far: { name: 'sea.wave' } } } },
  ],
])(
  "a template with a block %s of a plugin it doesn't need is switched off",
  async (_place, template) => {
    const contents = { templates: [template] };
    const catalog = [makePlugin('sea'), makePlugin('net', { contents })];

    const kernel = await startTestPlugins(catalog, ['sea', 'net']);

    expect(kernel.turnedOff).toMatchObject([{ plugin: 'net', reason: 'crashed' }]);
  },
);

test('tool groups keep the order their plugin lists them in', async () => {
  const toolGroups = [
    { name: 'make', title: 'sea.groups.make' },
    { name: 'listen', title: 'sea.groups.listen' },
    { name: 'share', title: 'sea.groups.share' },
  ];
  const kernel = await startTestPlugins([makePlugin('sea', { contents: { toolGroups } })], ['sea']);

  expect([...kernel.registry.toolGroups.keys()]).toEqual(['sea.make', 'sea.listen', 'sea.share']);
});
