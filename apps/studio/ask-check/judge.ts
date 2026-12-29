import type { Ask, JudgedOutcome, Outcome } from './ask-types';
import { playProject } from './play-project';
import type { Studio } from './open-studio';

// A block that failed before the ask is not the AI's mistake, unless an ask's own checks say it had to be fixed.
function newFailure({ before, after }: JudgedOutcome): string | undefined {
  const failure = after.failures.find((found) => !before.failures.includes(found));
  return failure && `a block fails when it plays: ${failure}`;
}

/** What is wrong with an outcome, each in one line. Empty when all of it is right. */
export async function judge(studio: Studio, ask: Ask, outcome: Outcome): Promise<string[]> {
  const judged: JudgedOutcome = {
    words: outcome.words,
    actions: outcome.actions,
    before: await playProject(studio.base, outcome.before),
    after: await playProject(studio.base, outcome.after),
  };
  const wrong = [newFailure, ...ask.checks]
    .map((check) => check(judged))
    .filter((problem) => problem !== undefined);
  // The app's own reason says more than what is missing because of it.
  if (wrong.length > 0 && outcome.problem !== undefined) {
    return [`the program still has a problem: ${outcome.problem}`, ...wrong];
  }
  return wrong;
}
