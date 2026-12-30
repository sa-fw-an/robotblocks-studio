import type { Check, JudgedOutcome } from '../ask-types';
import { hasCount } from './count-check';

/** One of these blocks ran, when Play is pressed or when an event comes. Names are full names. */
export function runsBlock(...names: readonly string[]): Check {
  return ({ after }) => {
    const runs = [after, ...after.events.map(({ played }) => played)];
    const hasRun = runs.some(({ ranBlocks }) => names.some((name) => ranBlocks.includes(name)));
    return hasRun ? undefined : `none of these blocks runs: ${names.join(', ')}`;
  };
}

/** An event starts a stack, like `sensors.when-key-pressed`, and that stack passes the check. `slot` must be in its slots, if it has any. */
export function onEvent(blocks: readonly string[], check: Check, slot = /(?:)/): Check {
  return (outcome) => {
    const problems = outcome.after.events
      .filter(({ block, slots }) => blocks.includes(block) && (slots === '[]' || slot.test(slots)))
      .map(({ played }) => {
        const after = { ...played, project: outcome.after.project, events: [] };
        return check({ ...outcome, after });
      });
    if (problems.length === 0) return `nothing starts with ${blocks.join(' or ')}`;
    return problems.includes(undefined) ? undefined : `on the event, ${problems[0] ?? ''}`;
  };
}

/** The project has one of these blocks, even one that no run reaches. */
export function hasBlock(...names: readonly string[]): Check {
  return hasCount(
    `blocks like ${names.join(', ')}`,
    ({ project }) => Object.values(project.blocks).filter(({ name }) => names.includes(name)),
    1,
  );
}

function otherActions({ actions }: JudgedOutcome): string[] {
  return actions.filter((name) => name !== 'play' && name !== 'stop');
}

/** An app action by this name ran, and no other but Play and Stop. */
export function runsOnly(action: RegExp): Check {
  return (outcome) => {
    const names = otherActions(outcome);
    if (names.length > 0 && names.every((name) => action.test(name))) return undefined;
    return `it did ${names.join(', ') || 'nothing'}, not ${String(action)}`;
  };
}

/** Nothing opened or was saved. */
export const runsNoAction: Check = (outcome) => {
  const names = otherActions(outcome);
  return names.length === 0 ? undefined : `it did ${names.join(', ')}`;
};

export const stopsPlaying: Check = ({ actions }) =>
  actions.includes('stop') ? undefined : 'it did not stop';

export const hasNoBlocks = hasCount('stacks', ({ project }) => project.stacks, 0, 0);
