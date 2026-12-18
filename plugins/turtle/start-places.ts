import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, Change, EditStep, PlainValue, Project } from '@rbs/plugin-api';
import type { StagePoint } from '../stage/services';
import info from './plugin';

/** Where a stack's turtle starts on Play, and which way it faces then. */
export type StartPlace = { x: number; y: number; heading: number };

/** The saved start places, by the top block id of each stack. */
export type StartPlaces = Record<BlockId, StartPlace>;

/** Where a turtle starts when no place is saved: the centre, facing up. */
export const HOME_PLACE: StartPlace = { x: 0, y: 0, heading: 0 };

// Plugin data comes from a project file, so only places made of three numbers are kept.
function readPlace(value: PlainValue): StartPlace | undefined {
  if (!isPlainObject(value)) return undefined;
  const { x, y, heading } = value;
  const isPlace = typeof x === 'number' && typeof y === 'number' && typeof heading === 'number';
  return isPlace ? { x, y, heading } : undefined;
}

/** Every start place saved in the project, kept as turtle's plugin data. */
export function readStartPlaces(project: Project): StartPlaces {
  const data = project.pluginData[info.name];
  if (!isPlainObject(data) || !isPlainObject(data.startPlaces)) return {};
  const places: StartPlaces = {};
  for (const [stack, value] of Object.entries(data.startPlaces)) {
    const place = readPlace(value);
    if (place !== undefined) places[stack] = place;
  }
  return places;
}

/** Where this stack's turtle starts on Play: its saved place, or home. */
export function startPlaceOf(project: Project, stack: BlockId): StartPlace {
  return readStartPlaces(project)[stack] ?? HOME_PLACE;
}

function makePlacesStep(project: Project, label: string, after: PlainValue | undefined): EditStep {
  const before = project.pluginData[info.name];
  const change: Change = { kind: 'setPluginData', plugin: info.name, before, after };
  return { label: `turtle.edits.${label}`, source: 'user', changes: [change], focus: [] };
}

/** The edit step that saves where a stack's turtle was dropped, keeping the way it faces. Places of deleted stacks go on the way. */
export function makeDropStep(project: Project, stack: BlockId, at: StagePoint): EditStep {
  const places = readStartPlaces(project);
  const kept: StartPlaces = {};
  for (const [id, place] of Object.entries(places)) {
    if (project.blocks[id] !== undefined) kept[id] = place;
  }
  // Whole stage units, so the x and y blocks show tidy numbers.
  const heading = places[stack]?.heading ?? HOME_PLACE.heading;
  kept[stack] = { x: Math.round(at.x), y: Math.round(at.y), heading };
  return makePlacesStep(project, 'moveStart', { startPlaces: kept });
}

/** The edit step that forgets every start place, so every turtle starts at home. Undefined when none is saved. */
export function makeForgetStep(project: Project): EditStep | undefined {
  if (project.pluginData[info.name] === undefined) return undefined;
  return makePlacesStep(project, 'forgetStarts', undefined);
}
