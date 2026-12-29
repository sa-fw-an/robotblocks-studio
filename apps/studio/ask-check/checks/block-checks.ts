import type { Check } from '../ask-types';
import type { PlayedProject } from '../play-project';

/** One of these blocks ran, when Play is pressed or when an event comes. Names are full names. */
export function runsBlock(...names: readonly string[]): Check {
  return ({ after }) => {
    const ran = [after, ...after.events.map(({ played }) => played)].flatMap(
      ({ ranBlocks }) => ranBlocks,
    );
    return names.some((name) => ran.includes(name))
      ? undefined
      : `none of these blocks runs: ${names.join(', ')}`;
  };
}

/** An event starts a stack, like `sensors.when-key-pressed`, and that stack passes the check. `slot` must be in one of its slots. */
export function onEvent(blocks: readonly string[], check: Check, slot = /(?:)/): Check {
  return (outcome) => {
    const events = outcome.after.events.filter(
      ({ block, slots }) =>
        blocks.includes(block) &&
        (Object.keys(slots).length === 0 || slot.test(Object.values(slots).join())),
    );
    if (events.length === 0) return `nothing starts with ${blocks.join(' or ')}`;
    const problems = events.map(({ played }) => {
      const after: PlayedProject = { ...played, project: outcome.after.project, events: [] };
      return check({ ...outcome, after });
    });
    return problems.includes(undefined) ? undefined : `on the event, ${problems[0] ?? ''}`;
  };
}

/** The project has this block, even one that no run reaches. */
export function hasBlock(...names: readonly string[]): Check {
  return ({ after: { project } }) => {
    const isThere = Object.values(project.blocks).some(({ name }) => names.includes(name));
    return isThere ? undefined : `it has none of these blocks: ${names.join(', ')}`;
  };
}

/** The project no longer fails, though it did before. */
export const fixesFailure: Check = ({ after }) =>
  after.failures.length === 0 ? undefined : `it still fails: ${after.failures[0] ?? ''}`;

/** An app action by this name ran, and no other but Play and Stop. */
export function runsOnly(action: RegExp): Check {
  return ({ actions }) => {
    const ran = actions.filter((name) => name !== 'play' && name !== 'stop');
    if (!ran.some((name) => action.test(name))) return `it did not do ${String(action)}`;
    const extra = ran.filter((name) => !action.test(name));
    return extra.length === 0 ? undefined : `it also did ${extra.join(', ')}`;
  };
}

export function ran(action: string): Check {
  return ({ actions }) => (actions.includes(action) ? undefined : `it did not ${action}`);
}

/** Nothing opened or was saved. */
export const runsNoAction: Check = ({ actions }) => {
  const others = actions.filter((name) => name !== 'play' && name !== 'stop');
  return others.length === 0 ? undefined : `it did ${others.join(', ')}`;
};
