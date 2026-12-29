/** How one ask went. `not asked` is a model that was busy or refused, so it says nothing about the answer. */
type Verdict = 'right' | 'wrong' | 'not asked';

/** One ask as the score counts it, with why it is not right. */
export type ScoredAsk = {
  group: string;
  words: string;
  verdict: Verdict;
  why: string;
  seconds: number;
};

const SHORT_WORDS = 70;

function countOf(asks: readonly ScoredAsk[], verdict: Verdict): number {
  return asks.filter((ask) => ask.verdict === verdict).length;
}

function scoreLine(name: string, asks: readonly ScoredAsk[]): string {
  const right = countOf(asks, 'right');
  const wasAsked = right + countOf(asks, 'wrong');
  const notAsked = asks.length - wasAsked;
  const seconds = asks.reduce((sum, ask) => sum + ask.seconds, 0) / Math.max(asks.length, 1);
  const missing = notAsked === 0 ? '' : `, ${notAsked} not asked`;
  return `${name.padEnd(18)} ${right} of ${wasAsked}${missing}, ${seconds.toFixed(1)} s each`;
}

/** The score as text: a line for each group, one for all, then each miss with why. */
export function writeScore(asks: readonly ScoredAsk[]): string {
  const groups = [...Map.groupBy(asks, ({ group }) => group)];
  const misses = asks
    .filter(({ verdict }) => verdict !== 'right')
    .map(({ verdict, words, why }) => `${verdict}: ${words.slice(0, SHORT_WORDS)}\n    ${why}`);
  return [
    ...groups.map(([name, ofGroup]) => scoreLine(name, ofGroup)),
    scoreLine('all', asks),
    '',
    ...misses,
    '',
  ].join('\n');
}
