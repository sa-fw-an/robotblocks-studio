import type { BlockCtx, BlockId, Value } from '@rbs/plugin-api';
import type { TurtleService } from '../turtle/services';
import memory from './memory';

// The last place `index heap` and `set heap entry` reach. `push` may go past it.
const LAST_PLACE = 1000;
// In index heap, -1 means the last entry.
const LAST_ENTRY = -1;

/** The heap of this stack. A stack's heap starts empty. */
export function heapOfStack(ctx: BlockCtx, stack: BlockId): Value[] {
  const heaps = ctx.sharedMemory(memory).heaps;
  const found = heaps[stack];
  if (found !== undefined) return found;
  const made: Value[] = [];
  heaps[stack] = made;
  return made;
}

/** The stack whose turtle this thread drives: its home stack, unless `as-thread` lent it another. */
function drivenStack(ctx: BlockCtx): BlockId {
  return ctx.service<TurtleService | undefined>('turtle')?.drivenStack(ctx) ?? ctx.thread.home;
}

/** The heap of the turtle this thread drives. Actions run inside the caller's thread, so they share it. */
export function heapOf(ctx: BlockCtx): Value[] {
  return heapOfStack(ctx, drivenStack(ctx));
}

/** Puts these entries in place of this thread's heap. */
export function replaceHeap(ctx: BlockCtx, entries: Value[]): void {
  ctx.sharedMemory(memory).heaps[drivenStack(ctx)] = entries;
}

/** A place in the heap, counting from 1, kept from 1 to 1,000. */
export function heapPlace(heap: readonly Value[], index: number): number {
  if (index === LAST_ENTRY) return Math.max(heap.length, 1);
  return Math.min(Math.max(Math.floor(index), 1), LAST_PLACE);
}

/** Reading or setting past the end first fills the gap with 0. */
export function fillTo(heap: Value[], place: number): void {
  while (heap.length < place) heap.push(0);
}

/** The entry at this place, counting from 1. */
export function readHeapEntry(heap: Value[], index: number): Value {
  const place = heapPlace(heap, index);
  fillTo(heap, place);
  return heap[place - 1] ?? 0;
}
