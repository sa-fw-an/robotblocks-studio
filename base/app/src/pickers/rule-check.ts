import { fractionToNumber, readFraction } from '@rbs/plugin-api';
import type { PlainValue, SlotRules } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { fillIn } from './picker-words';

// A fraction slot keeps text like `1/3`, so it is read as a number to check the limits.
function numberIn(value: PlainValue): number | undefined {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return undefined;
  const fraction = readFraction(value);
  return fraction === undefined ? undefined : fractionToNumber(fraction);
}

function numberProblem(rules: SlotRules, number: number, findText: FindText): string | undefined {
  if (rules.min !== undefined && number < rules.min) {
    return fillIn(findText('pickers.problems.tooSmall'), { min: String(rules.min) });
  }
  if (rules.more !== undefined && number <= rules.more) {
    return fillIn(findText('pickers.problems.notMoreThan'), { more: String(rules.more) });
  }
  if (rules.max !== undefined && number > rules.max) {
    return fillIn(findText('pickers.problems.tooBig'), { max: String(rules.max) });
  }
  if (rules.whole === true && !Number.isInteger(number)) {
    return findText('pickers.problems.notWhole');
  }
  return undefined;
}

/** Says, in friendly words, which slot rule the value breaks, or gives undefined when it keeps them all (04 §5.3). */
export function findRuleProblem(
  rules: SlotRules,
  value: PlainValue,
  findText: FindText,
): string | undefined {
  if (rules.allowed !== undefined && !rules.allowed.includes(value)) {
    const allowed = rules.allowed
      .map((item) => (typeof item === 'string' ? item : JSON.stringify(item)))
      .join(', ');
    return fillIn(findText('pickers.problems.notAllowed'), { allowed });
  }
  if (rules.notEmpty === true && typeof value === 'string' && value.trim() === '') {
    return findText('pickers.problems.empty');
  }
  const number = numberIn(value);
  return number === undefined ? undefined : numberProblem(rules, number, findText);
}
