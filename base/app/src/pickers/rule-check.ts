import { fractionToNumber, readFraction } from '@rbs/plugin-api';
import type { PlainValue, SlotRules } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { fillWords } from '../window/language-files';

// A fraction slot keeps text like `1/3`, so it is read as a number to check the limits.
function numberIn(value: PlainValue): number | undefined {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return undefined;
  const fraction = readFraction(value);
  return fraction === undefined ? undefined : fractionToNumber(fraction);
}

function numberProblem(rules: SlotRules, number: number, findText: FindText): string | undefined {
  if (rules.min !== undefined && number < rules.min) {
    return fillWords(findText('pickers.problems.tooSmall'), { min: rules.min });
  }
  if (rules.more !== undefined && number <= rules.more) {
    return fillWords(findText('pickers.problems.notMoreThan'), { more: rules.more });
  }
  if (rules.max !== undefined && number > rules.max) {
    return fillWords(findText('pickers.problems.tooBig'), { max: rules.max });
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
    return fillWords(findText('pickers.problems.notAllowed'), { allowed });
  }
  if (rules.notEmpty === true && typeof value === 'string' && value.trim() === '') {
    return findText('pickers.problems.empty');
  }
  const number = numberIn(value);
  return number === undefined ? undefined : numberProblem(rules, number, findText);
}
