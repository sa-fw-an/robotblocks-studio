import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';

/** A project this browser published, with the secret owner key that lets it change it. `project` is
 * the id of the project here that it tracks, so Save this moment knows where to save; null when unknown. */
export type MyProject = { id: string; title: string; ownerKey: string; project: string | null };

// The last remix opened: the project it opened as here, the shared project and version it came from.
type RemixOf = { project: string; sharedId: string; title: string; version: number | null };

/** What Planet keeps in this browser, never in the project. */
export type PlanetMemory = { mine: MyProject[]; remixOf: RemixOf | null };

/** What Planet keeps before anything is published. */
export const EMPTY_MEMORY: PlanetMemory = { mine: [], remixOf: null };

function textField(value: PlainValue | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

// Kept before saved versions, a project had no `project`, and a remix no `version`: both read as null.
function readMyProject(value: PlainValue): MyProject | undefined {
  if (!isPlainObject(value)) return undefined;
  const id = textField(value.id);
  const title = textField(value.title);
  const ownerKey = textField(value.ownerKey);
  if (id === undefined || title === undefined || ownerKey === undefined) return undefined;
  return { id, title, ownerKey, project: textField(value.project) ?? null };
}

function readRemixOf(value: PlainValue | undefined): RemixOf | null {
  if (value === undefined || !isPlainObject(value)) return null;
  const project = textField(value.project);
  const sharedId = textField(value.sharedId);
  const title = textField(value.title);
  if (project === undefined || sharedId === undefined || title === undefined) return null;
  const version = typeof value.version === 'number' ? value.version : null;
  return { project, sharedId, title, version };
}

/** What Planet kept in this browser last time, checked, since browser storage can hold anything. */
export function readMemory(saved: PlainValue | undefined): PlanetMemory {
  if (saved === undefined || !isPlainObject(saved)) return EMPTY_MEMORY;
  const mine = isList(saved.mine) ? saved.mine.map(readMyProject) : [];
  return {
    mine: mine.filter((project) => project !== undefined),
    remixOf: readRemixOf(saved.remixOf),
  };
}

/** Both memories together: `kept` wins, and `older` adds the projects `kept` doesn't have. */
export function joinMemory(kept: PlanetMemory, older: PlanetMemory): PlanetMemory {
  const keptIds = new Set(kept.mine.map((mine) => mine.id));
  const added = older.mine.filter((mine) => !keptIds.has(mine.id));
  return { mine: [...kept.mine, ...added], remixOf: kept.remixOf ?? older.remixOf };
}

/** The project of mine that tracks the project open here, if any. */
export function findTracked(memory: PlanetMemory, openProjectId: string): MyProject | undefined {
  return memory.mine.find((mine) => mine.project === openProjectId);
}
