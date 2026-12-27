import type { BlockId, ThreadId } from '@rbs/plugin-api';
import { isBefore } from './part';

/** Which block a thread is running, or undefined once the thread has ended. */
export type Highlight = { thread: ThreadId; block: BlockId | undefined };

// `dueAt` is later than `runTime` for what comes before the heard part: it all shows as that part starts.
type Moment = { runTime: number; dueAt: number };

type BookedHighlight = Moment & { highlight: Highlight };

// A plugin's change to the picture, like a line on the stage. The engine only calls it when it is due.
type BookedDrawing = Moment & { show: () => void };

// Booked in run time, so Pause and Step, which only move the offset, move these too.
export type VisualQueue = {
  highlights: BookedHighlight[];
  drawings: BookedDrawing[];
  // The run time the run is heard from. Nothing booked shows before it.
  startAt: number;
};

export function makeVisualQueue(): VisualQueue {
  return { highlights: [], drawings: [], startAt: -Infinity };
}

export function isQueueEmpty(queue: VisualQueue): boolean {
  return queue.highlights.length === 0 && queue.drawings.length === 0;
}

// Thread ids start again at 1 in every run, so nothing booked in an old run may reach a new one.
export function clearVisualQueue(queue: VisualQueue, startAt = -Infinity): void {
  queue.highlights = [];
  queue.drawings = [];
  queue.startAt = startAt;
}

function momentOf({ startAt }: VisualQueue, runTime: number): Moment {
  return { runTime, dueAt: Math.max(runTime, startAt) };
}

function inShowingOrder(first: Moment, second: Moment): number {
  return first.dueAt - second.dueAt || first.runTime - second.runTime;
}

/** A loop begins again: what its last pass booked still shows on time, just before the new pass's start. */
export function moveToNextPass(queue: VisualQueue, endAt: number, startAt: number): void {
  const move = <Booked extends Moment>(booked: Booked[]): Booked[] =>
    booked
      .filter(({ dueAt }) => isBefore(dueAt, endAt))
      .map((each) => {
        const dueAt = each.dueAt - endAt + startAt;
        return { ...each, runTime: dueAt, dueAt };
      });
  queue.highlights = move(queue.highlights);
  queue.drawings = move(queue.drawings);
  queue.startAt = startAt;
}

// A tight loop books a highlight per block at one time; only the newest per thread is ever shown,
// so it replaces the last one instead of growing the queue.
export function bookHighlight(queue: VisualQueue, runTime: number, highlight: Highlight): void {
  const last = queue.highlights.at(-1);
  if (last?.runTime === runTime && last.highlight.thread === highlight.thread) {
    last.highlight = highlight;
    return;
  }
  queue.highlights.push({ ...momentOf(queue, runTime), highlight });
}

export function bookDrawing(queue: VisualQueue, runTime: number, show: () => void): void {
  queue.drawings.push({ ...momentOf(queue, runTime), show });
}

// Takes out everything due by `dueRunTime`. Only the newest highlight per thread is kept.
export function takeDueHighlights(queue: VisualQueue, dueRunTime: number): Highlight[] {
  const due = queue.highlights.filter((booked) => booked.dueAt <= dueRunTime);
  queue.highlights = queue.highlights.filter((booked) => booked.dueAt > dueRunTime);
  const newest = new Map<ThreadId, Highlight>();
  for (const booked of due.toSorted(inShowingOrder)) {
    newest.set(booked.highlight.thread, booked.highlight);
  }
  return [...newest.values()];
}

// Every due drawing is shown, oldest first, so no line is lost. Equal times keep booking order.
export function showDueDrawings(queue: VisualQueue, dueRunTime: number): void {
  const due = queue.drawings.filter((booked) => booked.dueAt <= dueRunTime);
  queue.drawings = queue.drawings.filter((booked) => booked.dueAt > dueRunTime);
  for (const booked of due.toSorted(inShowingOrder)) {
    booked.show();
  }
}
