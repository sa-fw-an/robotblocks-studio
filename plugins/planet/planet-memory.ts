import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';

/** A project this browser published, with the secret owner key that lets it update or delete it. */
export type MyProject = { id: string; title: string; ownerKey: string };

// The last remix opened: the project it opened as here, and the shared project it came from.
type RemixOf = { project: string; sharedId: string; title: string };

/** What Planet keeps in this browser, never in the project. */
export type PlanetMemory = { mine: MyProject[]; remixOf: RemixOf | null };

function textField(value: PlainValue | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function readMyProject(value: PlainValue): MyProject | undefined {
  if (!isPlainObject(value)) return undefined;
  const id = textField(value.id);
  const title = textField(value.title);
  const ownerKey = textField(value.ownerKey);
  if (id === undefined || title === undefined || ownerKey === undefined) return undefined;
  return { id, title, ownerKey };
}

function readRemixOf(value: PlainValue | undefined): RemixOf | null {
  if (value === undefined || !isPlainObject(value)) return null;
  const project = textField(value.project);
  const sharedId = textField(value.sharedId);
  const title = textField(value.title);
  if (project === undefined || sharedId === undefined || title === undefined) return null;
  return { project, sharedId, title };
}

/** What Planet kept in this browser last time, checked, since browser storage can hold anything. */
export function readMemory(saved: PlainValue | undefined): PlanetMemory {
  if (saved === undefined || !isPlainObject(saved)) return { mine: [], remixOf: null };
  const mine = isList(saved.mine) ? saved.mine.map(readMyProject) : [];
  return {
    mine: mine.filter((project) => project !== undefined),
    remixOf: readRemixOf(saved.remixOf),
  };
}
