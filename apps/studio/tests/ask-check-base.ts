import type { Check, JudgedOutcome, Outcome } from '../ask-check/ask-types';
import { openAskProject } from '../ask-check/ask-studio';
import { openStudio } from '../ask-check/open-studio';
import type { Studio } from '../ask-check/open-studio';
import { playProject } from '../ask-check/play-project';

/** An answer made by hand: the program that is there after it, and before it when it matters, its words, and the app's actions that ran. */
export type MadeAnswer = { code?: string; before?: string; words?: string; actions?: string[] };

// Starting every plugin takes a second, so the tests share one app.
const studio = openStudio();

export function testStudio(): Promise<Studio> {
  return studio;
}

function projectOf(opened: Studio, code: string) {
  openAskProject(opened, { words: '', open: { code }, checks: [] });
  return opened.base.program.read();
}

/** A made answer as an outcome. With no program, the project stays as the ask found it. */
export async function outcomeOf(made: MadeAnswer): Promise<Outcome> {
  const opened = await studio;
  const before = projectOf(opened, made.before ?? '');
  const after = made.code === undefined ? before : projectOf(opened, made.code);
  return { words: made.words ?? 'Done.', actions: made.actions ?? [], before, after };
}

/** What a check says about a made answer. */
export async function checkMade(check: Check, made: MadeAnswer): Promise<string | undefined> {
  const { base } = await studio;
  const outcome = await outcomeOf(made);
  const judged: JudgedOutcome = {
    words: outcome.words,
    actions: outcome.actions,
    before: await playProject(base, outcome.before),
    after: await playProject(base, outcome.after),
  };
  return check(judged);
}
