import type { Ask, JudgedOutcome, Outcome } from './ask-types';
import { playProject } from './play-project';
import type { Studio } from './open-studio';

// A block that fails in a project the AI left as it was is not its mistake.
function findFailure({ before, after }: JudgedOutcome): string | undefined {
  const isChanged = JSON.stringify(before.project.blocks) !== JSON.stringify(after.project.blocks);
  const [failure] = after.failures;
  return isChanged && failure ? `a block fails when it plays: ${failure}` : undefined;
}

/** What is wrong with an outcome, each in one line. Empty when all of it is right. */
export async function judge({ base }: Studio, ask: Ask, outcome: Outcome): Promise<string[]> {
  const before = await playProject(base, outcome.before);
  const after = await playProject(base, outcome.after);
  const wrong = [findFailure, ...ask.checks]
    .map((check) => check({ ...outcome, before, after }))
    .filter((problem) => problem !== undefined);
  // The app's own reason says more than what is missing because of it.
  const { problem } = outcome;
  return wrong.length > 0 && problem !== undefined ? [problem, ...wrong] : wrong;
}
