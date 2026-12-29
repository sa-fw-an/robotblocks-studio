import type { ServerCalls } from './watch-server';

/** How one ask went, with why it is not right. `not asked` is a model that was busy or refused, so it says nothing about the answer. */
export type ScoredAsk = {
  group: string;
  words: string;
  verdict: 'right' | 'wrong' | 'not asked';
  why: string;
  calls: ServerCalls;
};

function scoreLine(name: string, asks: readonly ScoredAsk[]): string {
  const right = asks.filter(({ verdict }) => verdict === 'right').length;
  const notAsked = asks.filter(({ verdict }) => verdict === 'not asked').length;
  const seconds = asks.reduce((sum, { calls }) => sum + calls.seconds, 0) / asks.length;
  const missing = notAsked === 0 ? '' : `, ${notAsked} not asked`;
  return `${name.padEnd(18)} ${right} of ${asks.length - notAsked}${missing}, ${seconds.toFixed(1)} s each`;
}

/** The score as text: a line for each group, one for all, then each miss with why. */
export function writeScore(asks: readonly ScoredAsk[]): string {
  const groups = [...Map.groupBy(asks, ({ group }) => group)];
  const misses = asks.filter(({ verdict }) => verdict !== 'right');
  return [
    ...groups.map(([name, ofGroup]) => scoreLine(name, ofGroup)),
    `${scoreLine('all', asks)}\n`,
    ...misses.map(({ verdict, words, why }) => `${verdict}: ${words}\n    ${why}`),
  ].join('\n');
}
