import type { Project } from '@rbs/plugin-api';
import { convertStack, copyCollapsed } from './convert-blocks';
import type { Conversion } from './conversion';
import type { KeptFiles } from './kept-files';
import type { OldBlock } from './old-block';
import { SPECIAL_RULES } from './special-blocks';

/** What one old project became: our project, the old blocks that became placeholders, with counts, the old blocks left out on purpose,
 * and the drum names our kit lacks. */
export type ConvertedProject = {
  project: Project;
  unsupported: ReadonlyMap<string, number>;
  leftOut: ReadonlySet<string>;
  unknownDrums: ReadonlySet<string>;
};

/** The new project's own details: its id, its title, and the time it was made, as ISO text in UTC. */
export type ProjectDetails = { id: string; title: string; now: string };

/** Turns an old project's blocks into our project (05 §3), with a placeholder for each block we lack. */
export function convertOldProject(
  blocks: OldBlock[],
  files: KeptFiles,
  details: ProjectDetails,
): ConvertedProject {
  const conversion: Conversion = {
    oldBlocks: new Map(blocks.map((block) => [block.id, block])),
    blocks: {},
    stacks: [],
    unsupported: new Map(),
    leftOut: new Set(),
    unknownDrums: new Set(),
    converted: new Set(),
    specials: SPECIAL_RULES,
    start: undefined,
    files,
  };
  for (const block of blocks) {
    if (block.connections[0] === null) convertStack(conversion, block);
  }
  copyCollapsed(conversion);
  // No plugins are listed, so no upgrade step runs on blocks already in today's form (05 §8.1).
  // Saving lists them. A plugin can't read the app's version, so the app field stays empty (05 §3.3).
  const project: Project = {
    format: 1,
    id: details.id,
    title: details.title,
    created: details.now,
    modified: details.now,
    app: '',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: files.assets,
    stacks: conversion.stacks,
    blocks: conversion.blocks,
  };
  const { unsupported, leftOut, unknownDrums } = conversion;
  return { project, unsupported, leftOut, unknownDrums };
}
