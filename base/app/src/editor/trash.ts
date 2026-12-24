import type { BlockId, Position, Project } from '@rbs/plugin-api';
import type { ChangedMessage } from '@rbs/program';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';
import type { ProjectSource } from '../project-source';
import type { Fragments } from './fragments';
import { keepTrash, readKeptTrash } from './trash-keeping';
import type { ViewStates } from './trash-keeping';

// The trash keeps the last 100 deleted stacks per project; the oldest drop off. One delete of more keeps them all.
const TRASH_LIMIT = 100;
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

// A restored item and the top block its restore added, so undoing the restore can put the item back.
type Restored = { top: BlockId; item: TrashItem };

type TrashState = {
  items: TrashItem[];
  // Restores made since the project opened. Not kept: undo only reaches this visit's steps.
  restored: Restored[];
  // Items that undoing their delete took out, so redoing it can put them back.
  undone: TrashItem[];
  // The project this trash belongs to; undefined while its kept trash is still loading.
  projectId?: string;
};

/** The trash is editor view state, like zoom and pan, kept per project in this browser, newest first. */
export type Trash = StoreApi<TrashState>;

// The open project may change while its trash loads; then the newer open loads its own.
// A delete made while it loads is newer than the kept trash, so it goes first and is kept too.
async function loadTrash(
  trash: Trash,
  source: Pick<ProjectSource, 'read'>,
  viewStates: ViewStates,
): Promise<void> {
  const projectId = source.read().id;
  trash.setState({ items: [], restored: [], undone: [], projectId: undefined });
  const kept = await readKeptTrash(viewStates, projectId);
  if (source.read().id !== projectId) return;
  const items = [...trash.getState().items, ...kept].slice(0, Math.max(TRASH_LIMIT, kept.length));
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

function newestFirst(items: readonly TrashItem[]): TrashItem[] {
  return items.toSorted((first, second) => second.deletedAt - first.deletedAt);
}

// Swaps items in and out. With none to swap nothing is set, so the trash is not written again.
function swapItems(trash: Trash, taken: readonly TrashItem[], back: readonly TrashItem[]): void {
  if (taken.length === 0 && back.length === 0) return;
  trash.setState(({ items }) => ({
    items: newestFirst([...items.filter((item) => !taken.includes(item)), ...back]),
  }));
}

// Opening an example twice gives blocks with the same ids again, so two items can share a top. Only the newest is undone.
function findNewest(items: readonly TrashItem[], tops: ReadonlySet<BlockId>): TrashItem[] {
  return [...tops].flatMap((top) => items.find((item) => item.top === top) ?? []);
}

// Undoing a delete takes its items out of the trash, and undoing a restore puts its items back in.
function followUndo(trash: Trash, change: ChangedMessage): void {
  const { items, restored, undone } = trash.getState();
  const added = new Set(change.added);
  const removed = new Set(change.removed);
  const taken = findNewest(items, added);
  const back = restored.filter(({ top }) => removed.has(top)).map(({ item }) => item);
  swapItems(trash, taken, back);
  if (taken.length > 0) trash.setState({ undone: [...undone, ...taken] });
}

// Redo does the same the other way round.
function followRedo(trash: Trash, change: ChangedMessage): void {
  const { restored, undone } = trash.getState();
  const added = new Set(change.added);
  const removed = new Set(change.removed);
  const taken = restored.filter(({ top }) => added.has(top)).map(({ item }) => item);
  const back = undone.filter((item) => removed.has(item.top));
  swapItems(trash, taken, back);
  if (back.length > 0) trash.setState({ undone: undone.filter((item) => !back.includes(item)) });
}

function followChange(trash: Trash, change: ChangedMessage): void {
  if (change.source === 'undo') followUndo(trash, change);
  else if (change.source === 'redo') followRedo(trash, change);
  // A new edit leaves nothing to redo. Someone else's edit doesn't.
  else if (change.source !== 'shared') trash.setState({ undone: [] });
}

/** Makes the trash of the open project. Undo and redo of a delete or a restore move its item in or out, and each project has its own trash. */
export function makeTrash(
  source: Pick<ProjectSource, 'read' | 'subscribe'>,
  viewStates: ViewStates,
): Trash {
  const trash = createStore<TrashState>()(() => ({ items: [], restored: [], undone: [] }));
  keepEveryChange(trash, viewStates);
  void loadTrash(trash, source, viewStates);
  source.subscribe((update) => {
    if (update.kind === 'opened') {
      void loadTrash(trash, source, viewStates);
      return;
    }
    if (update.kind === 'changed') followChange(trash, update.change);
  });
  return trash;
}

/** Puts the items of one delete in the trash together. */
export function putInTrash(trash: Trash, ...items: readonly TrashItem[]): void {
  const limit = Math.max(TRASH_LIMIT, items.length);
  trash.setState((state) => ({ items: [...items, ...state.items].slice(0, limit) }));
}

function findFreePlace(taken: readonly Position[], at: Position): Position {
  let place = at;
  while (taken.some((other) => other.x === place.x && other.y === place.y)) {
    place = { x: place.x + RESTORE_NUDGE, y: place.y + RESTORE_NUDGE };
  }
  return place;
}

// Each item's place counts as taken for the items after it, so two never land on one spot.
function pickPlaces(project: Project, items: readonly TrashItem[]): Position[] {
  const taken: Position[] = project.stacks.map((stack) => ({ x: stack.x, y: stack.y }));
  return items.map((item) => {
    const place = findFreePlace(taken, item.at);
    taken.push(place);
    return place;
  });
}

type RestoreParts = { source: Pick<ProjectSource, 'read' | 'apply'>; fragments: Fragments };

// Each item comes back as one stack where it was, or next to it, all in one "add" edit step with new ids.
// Each item is one stack, so the step's new tops are the items' tops, in order.
async function restoreItems(
  trash: Trash,
  wanted: readonly TrashItem[],
  parts: RestoreParts,
  label: string,
): Promise<void> {
  // The items leave the trash before the wait, so a second click can't restore them again.
  const items = wanted.filter((item) => trash.getState().items.includes(item));
  if (items.length === 0) return;
  trash.setState((state) => ({ items: state.items.filter((other) => !items.includes(other)) }));
  const places = pickPlaces(parts.source.read(), items);
  const pieces = items.map((item, index) => ({ text: item.text, at: places[index] ?? item.at }));
  const putBack = () => {
    trash.setState((state) => ({ items: newestFirst([...state.items, ...items]) }));
  };
  // A failed restore, like an item a newer version wrote, puts the items back, then the error goes on.
  const step = await parts.fragments.pasteMany(pieces, label).catch((error: unknown) => {
    putBack();
    throw error;
  });
  // A refused restore, like one over the block limit, puts the items back in the trash.
  if (step === undefined) {
    putBack();
    return;
  }
  parts.source.apply(step);
  const restored = items.flatMap((item, index) => {
    const top = step.focus[index];
    return top === undefined ? [] : [{ top, item }];
  });
  // Only the newest restores are remembered, like the trash itself.
  const limit = Math.max(TRASH_LIMIT, restored.length);
  trash.setState((state) => ({ restored: [...restored, ...state.restored].slice(0, limit) }));
}

/** Puts a trash item back as a stack where it was, or next to it, as one edit step. */
export async function restoreFromTrash(
  trash: Trash,
  item: TrashItem,
  parts: RestoreParts,
): Promise<void> {
  await restoreItems(trash, [item], parts, 'editor.steps.restore');
}

/** Puts every trash item back, each where it was, as one edit step: one undo takes them all back. */
export async function restoreAll(trash: Trash, parts: RestoreParts): Promise<void> {
  await restoreItems(trash, trash.getState().items, parts, 'editor.steps.restoreAll');
}

/** Takes one item out of the trash: after a restore, or for good with "Delete forever". */
export function takeOutOfTrash(trash: Trash, item: TrashItem): void {
  trash.setState((state) => ({ items: state.items.filter((other) => other !== item) }));
}

export function emptyTrash(trash: Trash): void {
  trash.setState({ items: [] });
}
