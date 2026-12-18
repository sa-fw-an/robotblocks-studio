import type { PlainValue, Project } from '@rbs/plugin-api';
import { convertStack, copyCollapsed } from './convert-blocks';
import { ourId } from './conversion';
import type { Conversion } from './conversion';
import type { KeptFiles } from './kept-files';
import type { OldBlock } from './old-block';
import { SPECIAL_RULES } from './special-blocks';
import { liftToolStarts } from './tool-blocks';

/** What one old project became: our project, the old blocks that became placeholders, with counts,
 * and the drum names our kit lacks. */
export type ConvertedProject = {
  project: Project;
  unsupported: ReadonlyMap<string, number>;
  unknownDrums: ReadonlySet<string>;
};

// A muted old start becomes a Start that music's Mute silences. Music keeps that list as its plugin data.
function mutedStarts(conversion: Conversion): Record<string, PlainValue> {
  const muted = [...conversion.oldBlocks.values()]
    .filter((block) => block.isMuted && conversion.blocks[ourId(block)]?.name === 'logic.start')
    .map((block) => ourId(block));
  return muted.length === 0 ? {} : { music: { muted, soloed: [] } };
}

const DEGREES_IN_A_TURN = 360;

// An old start's turtle starts where the old file saved it. Turtle keeps these start places as its plugin data.
function startPlaces(conversion: Conversion): Record<string, PlainValue> {
  const places: Record<string, PlainValue> = {};
  for (const block of conversion.oldBlocks.values()) {
    const place = block.startPlace;
    if (place === undefined || conversion.blocks[ourId(block)]?.name !== 'logic.start') continue;
    const heading = ((place.heading % DEGREES_IN_A_TURN) + DEGREES_IN_A_TURN) % DEGREES_IN_A_TURN;
    if (place.x === 0 && place.y === 0 && heading === 0) continue;
    places[ourId(block)] = { x: place.x, y: place.y, heading };
  }
  return Object.keys(places).length === 0 ? {} : { turtle: { startPlaces: places } };
}

/** The new project's own details: its id, its title, and the time it was made, as ISO text in UTC. */
export type ProjectDetails = { id: string; title: string; now: string };

/** Turns an old project's blocks into our project, with a placeholder for each block we lack. */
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
    unknownDrums: new Set(),
    converted: new Set(),
    specials: SPECIAL_RULES,
    start: undefined,
    files,
  };
  for (const block of blocks) {
    if (block.connections[0] === null) convertStack(conversion, block);
  }
  liftToolStarts(conversion);
  copyCollapsed(conversion);
  // No plugins are listed, so no upgrade step runs and turtles wrap by the setting's default, as they did.
  // Saving lists them. A plugin can't read the app's version, so the app field stays empty.
  const project: Project = {
    format: 1,
    id: details.id,
    title: details.title,
    created: details.now,
    modified: details.now,
    app: '',
    plugins: [],
    settings: {},
    pluginData: { ...mutedStarts(conversion), ...startPlaces(conversion) },
    assets: files.assets,
    stacks: conversion.stacks,
    blocks: conversion.blocks,
  };
  const { unsupported, unknownDrums } = conversion;
  return { project, unsupported, unknownDrums };
}
