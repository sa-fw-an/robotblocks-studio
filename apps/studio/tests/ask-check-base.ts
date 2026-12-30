import { expect, test } from 'vitest';
import { openAskProject } from '../ask-check/ask-studio';
import type { Check, Outcome } from '../ask-check/ask-types';
import { notes, start } from '../ask-check/asks/open-projects';
import { judge } from '../ask-check/judge';
import { openStudio } from '../ask-check/open-studio';

/** An answer made by hand: the program that is there after it, and before it when it matters, its words, and the app's actions that ran. */
export type MadeAnswer = { code?: string; before?: string; words?: string; actions?: string[] };

/** A check with answers it must take, some of which do it another way, and answers it must turn down. */
export type Case = [name: string, check: Check, right: MadeAnswer[], wrong: MadeAnswer[]];

// Starting every plugin takes a second, so the tests share one app.
export const studio = await openStudio();

export const song = (body: string): MadeAnswer => ({ code: start(1, body) });
export const tune = (line: string) => song(notes(line));

function projectOf(open: string) {
  openAskProject(studio, { words: '', open, checks: [] });
  return studio.base.program.read();
}

/** What the checks say is wrong with a made answer. With no program, the project stays as the ask found it. */
export function judgeMade(checks: Check[], made: MadeAnswer): Promise<string[]> {
  const { words = 'Done.', actions = [] } = made;
  const before = projectOf(made.before ?? '');
  const after = made.code === undefined ? before : projectOf(made.code);
  const outcome: Outcome = { words, actions, before, after };
  return judge(studio, { words: '', checks }, outcome);
}

export function testChecks(cases: readonly Case[]): void {
  test.each(cases)('%s takes right answers only', async (_name, check, right, wrong) => {
    for (const made of right) expect(await judgeMade([check], made)).toEqual([]);
    for (const made of wrong) expect(await judgeMade([check], made)).not.toEqual([]);
  });
}
