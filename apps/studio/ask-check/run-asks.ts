import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { askInStudio } from './ask-studio';
import type { Answer } from './ask-studio';
import type { Ask, AskGroup } from './ask-types';
import { judge } from './judge';
import { openStudio } from './open-studio';
import type { Studio } from './open-studio';
import { writeScore } from './score';
import type { ScoredAsk } from './score';
import { watchServer } from './watch-server';
import type { ServerCalls } from './watch-server';

// A free plan takes only a few asks a minute, so there is a rest between two asks.
const REST_MS = 5000;
// A plan whose day is used up may only say that it is busy, again and again.
const MOST_NOT_ASKED = 3;

/** One ask as it is saved: the score's view of it, and its answer. */
type SavedAsk = ScoredAsk & { answer: Answer };
type ListedAsk = { group: string; ask: Ask };
type Given = { answer: Answer; calls: ServerCalls };

/** Where the answers are kept, and whether to judge the ones there again and ask nothing. */
export type RunOptions = { answersFile: string; isAgain: boolean };

async function score(studio: Studio, listed: ListedAsk, given: Given): Promise<SavedAsk> {
  const { group, ask } = listed;
  const { answer, calls } = given;
  const problems =
    'outcome' in answer ? await judge(studio, ask, answer.outcome) : [answer.noAnswer];
  const saved = { group, words: ask.words, calls, answer, why: problems.join('; ') };
  if (problems.length === 0) return { ...saved, verdict: 'right' };
  // A right answer counts even when a later try found the model busy; a wrong one may be wrong because of it.
  if (calls.notAsked === undefined) return { ...saved, verdict: 'wrong' };
  return { ...saved, verdict: 'not asked', why: `${calls.notAsked}; ${saved.why}` };
}

function shouldStop(saved: readonly SavedAsk[]): boolean {
  const newest = saved.slice(-MOST_NOT_ASKED);
  const isStuck = newest.every(({ verdict }) => verdict === 'not asked');
  return (isStuck && newest.length === MOST_NOT_ASKED) || saved.at(-1)?.calls.stopsAll === true;
}

async function askAll(studio: Studio, asks: ListedAsk[], file: string): Promise<SavedAsk[]> {
  const saved: SavedAsk[] = [];
  for (const listed of asks) {
    if (saved.length > 0) await sleep(REST_MS);
    const { result: answer, calls } = await watchServer(() => askInStudio(listed.ask));
    const scored = await score(studio, listed, { answer, calls });
    saved.push(scored);
    writeFileSync(file, JSON.stringify(saved, null, 1));
    process.stdout.write(`${scored.verdict.padEnd(10)} ${scored.words}\n`);
    if (shouldStop(saved)) {
      process.stdout.write('Stopped, as the model takes no more asks.\n');
      break;
    }
  }
  return saved;
}

async function judgeAgain(studio: Studio, asks: ListedAsk[], file: string): Promise<SavedAsk[]> {
  // A checked boundary: `askAll` wrote this file.
  const kept = JSON.parse(readFileSync(file, 'utf8')) as SavedAsk[];
  const saved: SavedAsk[] = [];
  for (const listed of asks) {
    const given = kept.find(({ words }) => words === listed.ask.words);
    if (given !== undefined) saved.push(await score(studio, listed, given));
  }
  return saved;
}

/** Asks what has `only` in its group or words, or judges the kept answers again, and prints the score. */
export async function runAsks(
  groups: readonly AskGroup[],
  only: string,
  { answersFile, isAgain }: RunOptions,
): Promise<void> {
  const asks = groups
    .flatMap(({ name, asks: ofGroup }) => ofGroup.map((ask) => ({ group: name, ask })))
    .filter(({ group, ask }) => group.includes(only) || ask.words.includes(only));
  const saved = await (isAgain ? judgeAgain : askAll)(await openStudio(), asks, answersFile);
  const calls = saved.reduce((sum, ask) => sum + ask.calls.count, 0);
  process.stdout.write(`\n${writeScore(saved)}\n\n${calls} calls. Answers: ${answersFile}\n`);
}
