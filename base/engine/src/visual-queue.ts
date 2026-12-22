import type { BlockId, ThreadId } from '@rbs/plugin-api';

/** Which block a thread is running, or undefined once the thread has ended. */
export type Highlight = { thread: ThreadId; block: BlockId | undefined };

type BookedHighlight = { runTime: number; highlight: Highlight };

// A plugin's change to the picture, like a line on the stage. The engine only calls it when it is due.
type BookedDrawing = { runTime: number; show: () => void };

// Booked in run time, so Pause and Step, which only move the offset, move these too.
export type VisualQueue = { highlights: BookedHighlight[]; drawings: BookedDrawing[] };

export function makeVisualQueue(): VisualQueue {
  return { highlights: [], drawings: [] };
}

export function isQueueEmpty(queue: VisualQueue): boolean {
  return queue.highlights.length === 0 && queue.drawings.length === 0;
}

// Thread ids start again at 1 in every run, so nothing booked in an old run may reach a new one.
export function clearVisualQueue(queue: VisualQueue): void {
  queue.highlights = [];
  queue.drawings = [];
}

// A tight loop books a highlight per block at one time; only the newest per thread is ever shown,
// so it replaces the last one instead of growing the queue.
export function bookHighlight(queue: VisualQueue, runTime: number, highlight: Highlight): void {
  const last = queue.highlights.at(-1);
  if (last?.runTime === runTime && last.highlight.thread === highlight.thread) {
    last.highlight = highlight;
    return;
  }
  queue.highlights.push({ runTime, highlight });
}

export function bookDrawing(queue: VisualQueue, runTime: number, show: () => void): void {
  queue.drawings.push({ runTime, show });
}

// Takes out everything due by `dueRunTime`. Only the newest highlight per thread is kept.
export function takeDueHighlights(queue: VisualQueue, dueRunTime: number): Highlight[] {
  const due = queue.highlights.filter((booked) => booked.runTime <= dueRunTime);
  queue.highlights = queue.highlights.filter((booked) => booked.runTime > dueRunTime);
  const newest = new Map<ThreadId, Highlight>();
  for (const booked of due.toSorted((first, second) => first.runTime - second.runTime)) {
    newest.set(booked.highlight.thread, booked.highlight);
  }
  return [...newest.values()];
}

// Every due drawing is shown, oldest first, so no line is lost. Equal times keep booking order.
export function showDueDrawings(queue: VisualQueue, dueRunTime: number): void {
  const due = queue.drawings.filter((booked) => booked.runTime <= dueRunTime);
  queue.drawings = queue.drawings.filter((booked) => booked.runTime > dueRunTime);
  for (const booked of due.toSorted((first, second) => first.runTime - second.runTime)) {
    booked.show();
  }
}
