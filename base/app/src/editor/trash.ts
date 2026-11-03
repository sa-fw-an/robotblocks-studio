import type { BlockId, Position, Project } from '@rbs/plugin-api';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';
import type { ProjectSource } from '../project-source';
import type { Fragments } from './fragments';
import { keepTrash, readKeptTrash } from './trash-keeping';
import type { ViewStates } from './trash-keeping';

// The trash keeps the last 50 deletes per project; the oldest drop off (08 §9).
const TRASH_LIMIT = 50;
// A restored stack that would land exactly on another one is moved by this much, until the place is free.
const RESTORE_NUDGE = 20;

/** One delete in the trash: the deleted blocks as fragment text, their top block, where their stack was, and when. */
export type TrashItem = {
  text: string;
  top: BlockId;
  blockName: string;
  count: number;
  at: Position;
  // A page time in ms (Date.now()), shown as "deleted 2 minutes ago".
  deletedAt: number;
};

type TrashState = {
  items: TrashItem[];
  // The project this trash belongs to; undefined while its kept trash is still loading.
  projectId?: string;
};

/** The trash is editor view state, like zoom and pan, kept per project in this browser, newest first (08 §3, §9). */
export type Trash = StoreApi<TrashState>;

// The open project may change while its trash loads; then the newer open loads its own.
// A delete made while it loads is newer than the kept trash, so it goes first and is kept too.
async function loadTrash(
  trash: Trash,
  source: Pick<ProjectSource, 'read'>,
  viewStates: ViewStates,
): Promise<void> {
  const projectId = source.read().id;
  trash.setState({ items: [], projectId: undefined });
  const kept = await readKeptTrash(viewStates, projectId);
  if (source.read().id !== projectId) return;
  const items = [...trash.getState().items, ...kept].slice(0, TRASH_LIMIT);
  trash.setState({ items, projectId });
  if (items.length !== kept.length) await keepTrash(viewStates, projectId, items);
}

// Every change is kept at once. Loading a project's trash is not a change, so it is not written back.
function keepEveryChange(trash: Trash, viewStates: ViewStates): void {
  trash.subscribe((state, previous) => {
    if (state.projectId === undefined || state.projectId !== previous.projectId) return;
    if (state.items !== previous.items) void keepTrash(viewStates, state.projectId, state.items);
  });
}

/** Makes the trash of the open project. Undoing a delete takes it back out, and each project has its own trash (08 §9). */
export function makeTrash(
  source: Pick<ProjectSource, 'read' | 'subscribe'>,
  viewStates: ViewStates,
): Trash {
  const trash = createStore<TrashState>()(() => ({ items: [] }));
  keepEveryChange(trash, viewStates);
  void loadTrash(trash, source, viewStates);
  source.subscribe((update) => {
    if (update.kind === 'opened') {
      void loadTrash(trash, source, viewStates);
      return;
    }
    if (update.kind !== 'changed' || update.change.source !== 'undo') return;
    const added = new Set(update.change.added);
    trash.setState({ items: trash.getState().items.filter((item) => !added.has(item.top)) });
  });
  return trash;
}

export function putInTrash(trash: Trash, item: TrashItem): void {
  trash.setState((state) => ({ items: [item, ...state.items].slice(0, TRASH_LIMIT) }));
}

function findFreePlace(project: Project, at: Position): Position {
  let place = at;
  while (project.stacks.some((stack) => stack.x === place.x && stack.y === place.y)) {
    place = { x: place.x + RESTORE_NUDGE, y: place.y + RESTORE_NUDGE };
  }
  return place;
}

/** Puts a trash item back as a stack where it was, or next to it, as one "add" edit step with new ids (08 §9). */
export async function restoreFromTrash(
  trash: Trash,
  item: TrashItem,
  parts: { source: Pick<ProjectSource, 'read' | 'apply'>; fragments: Fragments },
): Promise<void> {
  const at = findFreePlace(parts.source.read(), item.at);
  const step = await parts.fragments.paste(item.text, at, 'editor.steps.restore');
  // A refused restore, like one over the block limit, leaves the item in the trash.
  if (step === undefined) return;
  parts.source.apply(step);
  takeOutOfTrash(trash, item);
}

/** Takes one item out of the trash: after a restore, or for good with "Delete forever" (08 §9). */
export function takeOutOfTrash(trash: Trash, item: TrashItem): void {
  trash.setState((state) => ({ items: state.items.filter((other) => other !== item) }));
}

export function emptyTrash(trash: Trash): void {
  trash.setState({ items: [] });
}
