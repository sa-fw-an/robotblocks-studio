import type { Check } from '../ask-types';
import type { PlayedProject } from '../play-project';

/** The project has from `least` to `most` of the things that `find` finds. */
export function hasCount(
  what: string,
  find: (after: PlayedProject) => readonly unknown[],
  least: number,
  most = Infinity,
): Check {
  return ({ after }) => {
    const { length } = find(after);
    if (length >= least && length <= most) return undefined;
    return `it has ${length} ${what}, not ${most === Infinity ? `${least} or more` : most}`;
  };
}

/** Right when any one of these checks is, for a wish that can be met in more than one way. */
export function either(...checks: readonly Check[]): Check {
  return (outcome) => {
    const problems = checks.map((check) => check(outcome));
    return problems.includes(undefined) ? undefined : problems.join(', and ');
  };
}
