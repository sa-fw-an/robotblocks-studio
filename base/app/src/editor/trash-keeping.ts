import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { AppStorage } from '../storage';
import type { TrashItem } from './trash';

/** Where each project's trash is kept: in its view state in this browser, never in the project (10 §7.1). */
export type ViewStates = Pick<AppStorage, 'readViewState' | 'writeViewState'>;

function isPosition(value: PlainValue | undefined): value is { x: number; y: number } {
  return isPlainObject(value) && typeof value.x === 'number' && typeof value.y === 'number';
}

// Stored data may come from an older or damaged app, so each item is checked like a file (13 §3.3).
function readTrashItem(value: PlainValue): TrashItem | undefined {
  if (!isPlainObject(value)) return undefined;
  const { text, top, blockName, count, at, deletedAt } = value;
  if (typeof text !== 'string' || typeof top !== 'string' || typeof blockName !== 'string') {
    return undefined;
  }
  if (typeof count !== 'number' || typeof deletedAt !== 'number' || !isPosition(at)) {
    return undefined;
  }
  return { text, top, blockName, count, at: { x: at.x, y: at.y }, deletedAt };
}

/** The trash kept for a project, newest first. Empty if none is kept. */
export async function readKeptTrash(
  viewStates: ViewStates,
  projectId: string,
): Promise<TrashItem[]> {
  const trash = (await viewStates.readViewState(projectId))?.trash;
  if (!isList(trash)) return [];
  return trash.flatMap((value) => {
    const item = readTrashItem(value);
    return item === undefined ? [] : [item];
  });
}

/** Keeps a project's trash, next to anything else in its view state. */
export async function keepTrash(
  viewStates: ViewStates,
  projectId: string,
  items: readonly TrashItem[],
): Promise<void> {
  const viewState = (await viewStates.readViewState(projectId)) ?? {};
  await viewStates.writeViewState(projectId, { ...viewState, trash: items });
}
