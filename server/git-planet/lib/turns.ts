import { httpError } from './http-error.ts';

/** Runs work when its turn comes, and gives back what it gives. */
export type TakeTurn = <Result>(work: () => Promise<Result>) => Promise<Result>;

/** Lets only a few works run at once. The next ones wait, and past `mostWaiting` they fail with 503. */
export function makeTurns(mostAtOnce: number, mostWaiting: number): TakeTurn {
  let running = 0;
  const waiting: (() => void)[] = [];

  async function waitForTurn(): Promise<void> {
    if (running < mostAtOnce) {
      running += 1;
      return;
    }
    if (waiting.length >= mostWaiting) throw httpError(503, 'busy');
    // The one that ends hands its place over, so the count of running stays the same.
    await new Promise<void>((resolve) => waiting.push(resolve));
  }

  function endTurn(): void {
    const next = waiting.shift();
    if (next === undefined) running -= 1;
    else next();
  }

  return async (work) => {
    await waitForTurn();
    try {
      return await work();
    } finally {
      endTurn();
    }
  };
}

const lastInLine = new Map<string, Promise<unknown>>();

/** Runs works with the same key one after the other, in the order they came. */
export function inTurn<Result>(key: string, work: () => Promise<Result>): Promise<Result> {
  const turn = (lastInLine.get(key) ?? Promise.resolve()).then(work, work);
  const ended = turn.then(
    () => undefined,
    () => undefined,
  );
  lastInLine.set(key, ended);
  // The last in line leaves nothing behind.
  void ended.then(() => {
    if (lastInLine.get(key) === ended) lastInLine.delete(key);
  });
  return turn;
}
