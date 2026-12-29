import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { askInStudio } from './ask-studio';
import type { Answer } from './ask-studio';
import type { Ask } from './ask-types';
import { ASK_GROUPS } from './asks/ask-list';
import { judge } from './judge';
import { openStudio } from './open-studio';
import type { Studio } from './open-studio';
import { writeScore } from './score';
import type { ScoredAsk } from './score';
import { watchServer } from './watch-server';
import type { ServerCalls } from './watch-server';

// A free plan takes only a few asks a minute, so there is a rest between two asks.
const SECONDS_BETWEEN = 5;
// A plan whose day is used up may only say that it is busy, again and again.
const MOST_NOT_ASKED = 3;

/** One ask as it is saved: its answer, the calls it took and the score's view of it. */
type SavedAsk = ScoredAsk & { calls: ServerCalls; answer: Answer };

type ListedAsk = { group: string; ask: Ask };

/** What to run: only asks whose group or words hold `only`, and where the answers are kept. `isAgain` judges the kept answers and asks nothing. */
export type RunOptions = { only: string; answersFile: string; isAgain: boolean };

function listAsks(only: string): ListedAsk[] {
  return ASK_GROUPS.flatMap(({ name, asks }) => asks.map((ask) => ({ group: name, ask }))).filter(
    ({ group, ask }) => group.includes(only) || ask.words.includes(only),
  );
}

async function scoreAnswer(
  studio: Studio,
  { group, ask }: ListedAsk,
  given: Pick<SavedAsk, 'answer' | 'calls'>,
): Promise<SavedAsk> {
  const { answer, calls } = given;
  const problems =
    'outcome' in answer ? await judge(studio, ask, answer.outcome) : [answer.noAnswer];
  const { seconds } = calls;
  const saved = { ...given, group, words: ask.words, seconds, why: problems.join('; ') };
  if (problems.length === 0) return { ...saved, verdict: 'right' };
  // A right answer counts even when a later try found the model busy; a wrong one may be wrong because of it.
  if (calls.notAsked === undefined) return { ...saved, verdict: 'wrong' };
  return { ...saved, verdict: 'not asked', why: `${calls.notAsked}; ${saved.why}` };
}

function shouldStop(saved: readonly SavedAsk[]): boolean {
  const newest = saved.slice(-MOST_NOT_ASKED);
  const isStuck =
    newest.length === MOST_NOT_ASKED && newest.every(({ verdict }) => verdict === 'not asked');
  return isStuck || saved.at(-1)?.calls.stopsAll === true;
}

async function askAll(studio: Studio, { only, answersFile }: RunOptions): Promise<SavedAsk[]> {
  const saved: SavedAsk[] = [];
  for (const listed of listAsks(only)) {
    if (saved.length > 0) await sleep(SECONDS_BETWEEN * 1000);
    const { result: answer, calls } = await watchServer(() => askInStudio(listed.ask));
    const scored = await scoreAnswer(studio, listed, { answer, calls });
    saved.push(scored);
    writeFileSync(answersFile, JSON.stringify(saved, null, 1));
    process.stdout.write(`${scored.verdict.padEnd(10)} ${listed.ask.words}\n`);
    if (shouldStop(saved)) {
      process.stdout.write(`Stopped, as the model takes no more asks: ${scored.why}\n`);
      break;
    }
  }
  return saved;
}

async function judgeAgain(studio: Studio, options: RunOptions): Promise<SavedAsk[]> {
  // A checked boundary: `askAll` wrote this file.
  const kept = JSON.parse(readFileSync(options.answersFile, 'utf8')) as SavedAsk[];
  const saved: SavedAsk[] = [];
  for (const listed of listAsks(options.only)) {
    const answer = kept.find(({ words }) => words === listed.ask.words);
    if (answer !== undefined) saved.push(await scoreAnswer(studio, listed, answer));
  }
  return saved;
}

/** Asks everything, or judges the kept answers again, and prints the score. */
export async function runAsks(options: RunOptions): Promise<void> {
  const studio = await openStudio();
  const saved = await (options.isAgain ? judgeAgain(studio, options) : askAll(studio, options));
  const calls = saved.reduce((sum, ask) => sum + ask.calls.count, 0);
  process.stdout.write(`\n${writeScore(saved)}\n${calls} calls. Answers: ${options.answersFile}\n`);
}
