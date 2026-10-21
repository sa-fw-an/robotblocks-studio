import type { BlockId, ThreadId } from '@rbs/plugin-api';

/** Which block a thread is running, or undefined once the thread has ended (07 §5, 08 §12). */
export type Highlight = { thread: ThreadId; block: BlockId | undefined };

type BookedHighlight = { runTime: number; highlight: Highlight };

// Booked in run time, so Pause and Step, which only move the offset, move these too (07 §3.2).
export type VisualQueue = { booked: BookedHighlight[] };

export function makeVisualQueue(): VisualQueue {
  return { booked: [] };
}

export function bookHighlight(queue: VisualQueue, runTime: number, highlight: Highlight): void {
  queue.booked.push({ runTime, highlight });
}

// Takes out everything due by `dueRunTime`. Only the newest highlight per thread is kept (07 §5).
export function takeDueHighlights(queue: VisualQueue, dueRunTime: number): Highlight[] {
  const due = queue.booked.filter((booked) => booked.runTime <= dueRunTime);
  queue.booked = queue.booked.filter((booked) => booked.runTime > dueRunTime);
  const newest = new Map<ThreadId, Highlight>();
  for (const booked of due.toSorted((first, second) => first.runTime - second.runTime)) {
    newest.set(booked.highlight.thread, booked.highlight);
  }
  return [...newest.values()];
}
