import { convertStack, copyCollapsed } from './conversion.ts';
import type { Conversion, OurBlock, OurStack } from './conversion.ts';
import type { V3Block } from './read-v3-file.ts';
import { SPECIAL_RULES } from './special-blocks.ts';
import type { OurAsset } from './v3-pictures.ts';

type OurPlugin = { name: string; version: number };

/** Our project file's data (05 §3). */
type OurProject = {
  format: number;
  id: string;
  title: string;
  created: string;
  modified: string;
  app: string;
  plugins: OurPlugin[];
  settings: Record<string, never>;
  pluginData: Record<string, never>;
  assets: OurAsset[];
  stacks: OurStack[];
  blocks: Record<string, OurBlock>;
};

/** What one v3 file became: our project, its asset files by path, and the v3 blocks that became placeholders, with counts. */
export type ConvertedProject = {
  project: OurProject;
  assetFiles: Map<string, Uint8Array>;
  blockCount: number;
  unsupported: Map<string, number>;
};

// The plugins in the order they load, each after the plugins it needs, with today's versions.
const PLUGIN_ORDER = [
  'logic',
  'stage',
  'turtle',
  'sound',
  'music',
  'drums',
  'tools',
  'sampler',
  'data',
  'ensemble',
  'program-blocks',
  'sensors',
  'mic',
  'media',
  'camera',
  'status',
  'phrase-maker',
  'pitch-staircase',
  'pitch-slider',
  'arpeggio',
];
const PLUGIN_VERSIONS: Record<string, number> = { music: 2 };
const PLUGIN_NEEDS: Record<string, string[]> = {
  turtle: ['stage'],
  music: ['sound'],
  drums: ['sound', 'music'],
  sampler: ['tools', 'music', 'sound'],
  sensors: ['stage'],
  mic: ['sound'],
  media: ['stage'],
  camera: ['stage', 'media'],
  status: ['tools'],
  'phrase-maker': ['tools', 'sound', 'music', 'logic'],
  'pitch-staircase': ['tools', 'music', 'sound', 'logic'],
  'pitch-slider': ['tools', 'music', 'sound', 'logic'],
  arpeggio: ['tools', 'music', 'sound', 'logic'],
};
// The file says when it was made; a fixed date keeps each run of the converter making the same files.
const MADE_ON = '2026-10-22T00:00:00Z';

function listPlugins(conversion: Conversion): OurPlugin[] {
  const used = new Set<string>();
  for (const block of Object.values(conversion.blocks)) {
    const plugin = block.name.slice(0, block.name.indexOf('.'));
    used.add(plugin);
    for (const need of PLUGIN_NEEDS[plugin] ?? []) used.add(need);
  }
  return PLUGIN_ORDER.filter((plugin) => used.has(plugin)).map((name) => ({
    name,
    version: PLUGIN_VERSIONS[name] ?? 1,
  }));
}

/** Turns a v3 project's blocks into our project file's data (05 §3), with a placeholder for each block we lack. */
export function convertV3Project(blocks: V3Block[], id: string, title: string): ConvertedProject {
  const conversion: Conversion = {
    v3Blocks: new Map(blocks.map((block) => [block.id, block])),
    blocks: {},
    stacks: [],
    unsupported: new Map(),
    specials: SPECIAL_RULES,
    start: undefined,
    pictures: { assets: [], files: new Map() },
  };
  for (const block of blocks) {
    if (block.connections[0] === null) convertStack(conversion, block);
  }
  copyCollapsed(conversion);
  const project: OurProject = {
    format: 1,
    id,
    title,
    created: MADE_ON,
    modified: MADE_ON,
    app: '0.1.0',
    plugins: listPlugins(conversion),
    settings: {},
    pluginData: {},
    assets: conversion.pictures.assets,
    stacks: conversion.stacks,
    blocks: conversion.blocks,
  };
  return {
    project,
    assetFiles: conversion.pictures.files,
    blockCount: Object.keys(conversion.blocks).length,
    unsupported: conversion.unsupported,
  };
}
