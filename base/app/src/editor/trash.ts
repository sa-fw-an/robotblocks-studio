import type { Position, Project } from '@rbs/plugin-api';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';
import type { ProjectSource } from '../project-source';
import { makeAddStep } from './block-steps';
import type { LooseBlocks } from './block-steps';

// The trash keeps the last 50 deletes per project; the oldest drop off (08 §9).
const TRASH_LIMIT = 50;
// A restored stack that would land exactly on another one is moved by this much, until the place is free.
const RESTORE_NUDGE = 20;

/** One delete in the trash: the deleted blocks and where their stack was. */
export type TrashItem = { deleted: LooseBlocks; at: Position };

/** The trash: memory only for now, newest first (08 §3, §9). */
export type Trash = StoreApi<{ items: TrashItem[] }>;

/** Makes the trash. Undoing a delete takes it back out, so the blocks never exist twice (08 §9). */
export function makeTrash(source: Pick<ProjectSource, 'subscribe'>): Trash {
  const trash = createStore<{ items: TrashItem[] }>()(() => ({ items: [] }));
  source.subscribe((update) => {
    if (update.kind !== 'changed' || update.change.source !== 'undo') return;
    const added = new Set(update.change.added);
    const items = trash.getState().items.filter((item) => !added.has(item.deleted.top));
    trash.setState({ items });
  });
  return trash;
}

export function putInTrash(trash: Trash, deleted: LooseBlocks, at: Position): void {
  const item = { deleted, at };
  trash.setState((state) => ({ items: [item, ...state.items].slice(0, TRASH_LIMIT) }));
}

function findFreePlace(project: Project, at: Position): Position {
  let place = at;
  while (project.stacks.some((stack) => stack.x === place.x && stack.y === place.y)) {
    place = { x: place.x + RESTORE_NUDGE, y: place.y + RESTORE_NUDGE };
  }
  return place;
}

/** Puts a trash item back as a stack where it was, or next to it, as one "add" edit step (08 §9). */
export function restoreFromTrash(
  trash: Trash,
  item: TrashItem,
  source: Pick<ProjectSource, 'read' | 'apply'>,
): void {
  const project = source.read();
  const at = findFreePlace(project, item.at);
  source.apply(makeAddStep(project, item.deleted, at, 'editor.steps.restore'));
  trash.setState((state) => ({ items: state.items.filter((other) => other !== item) }));
}

export function emptyTrash(trash: Trash): void {
  trash.setState({ items: [] });
}
