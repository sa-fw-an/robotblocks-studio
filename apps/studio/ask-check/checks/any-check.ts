import type { Check } from '../ask-types';

/** Right when any one of these checks is, for a wish that can be met in more than one way. */
export function either(...checks: readonly Check[]): Check {
  return (outcome) => {
    const problems = checks.map((check) => check(outcome));
    return problems.includes(undefined) ? undefined : problems.join(', and ');
  };
}

/** Both checks at once, to use as one way in `either`. */
export function both(...checks: readonly Check[]): Check {
  return (outcome) =>
    checks.map((check) => check(outcome)).find((problem) => problem !== undefined);
}
