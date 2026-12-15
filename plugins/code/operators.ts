/** A block written as a JavaScript sign, like `a + b` for plus, and how tightly the sign holds its values. */
export type Operator = { sign: string; precedence: number };

/** How tightly `!a` holds its value: tighter than every sign between two values. */
const NOT_PRECEDENCE = 7;

// The same order as JavaScript, loosest first: `a || b && c` is `a || (b && c)`, and
// `a + b * c` is `a + (b * c)`. The left and right slots go either side of the sign.
const OPERATORS: Readonly<Record<string, Operator>> = {
  'logic.or': { sign: '||', precedence: 1 },
  'logic.and': { sign: '&&', precedence: 2 },
  'logic.equal': { sign: '===', precedence: 3 },
  'logic.not-equal': { sign: '!==', precedence: 3 },
  'logic.less': { sign: '<', precedence: 4 },
  'logic.more': { sign: '>', precedence: 4 },
  'logic.at-most': { sign: '<=', precedence: 4 },
  'logic.at-least': { sign: '>=', precedence: 4 },
  'logic.plus': { sign: '+', precedence: 5 },
  'logic.minus': { sign: '-', precedence: 5 },
  'logic.times': { sign: '*', precedence: 6 },
  'logic.divide': { sign: '/', precedence: 6 },
  'logic.mod': { sign: '%', precedence: 6 },
  'logic.not': { sign: '!', precedence: NOT_PRECEDENCE },
};

/** The sign a block is written with, or undefined for a block written as a call. */
export function operatorOf(fullName: string): Operator | undefined {
  return OPERATORS[fullName];
}

/** The block a sign between two values stands for, like `logic.plus` for `+`, with its sign, or undefined when it is no such sign. */
export function findSign(sign: string): (Operator & { fullName: string }) | undefined {
  for (const [fullName, operator] of Object.entries(OPERATORS)) {
    if (operator.sign === sign && operator.precedence < NOT_PRECEDENCE) {
      return { fullName, ...operator };
    }
  }
  return undefined;
}
