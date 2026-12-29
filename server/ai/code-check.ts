// How to do what a variable or a loop counter does in other languages.
const BOX =
  "keep a number that changes in a box: mouse.set('n', 1) before the loop, mouse.get('n') as the value and mouse.changeBy('n', 1) in the loop";

// The mistakes models make most often in the app's code language, each with the words that tell the
// model how to fix it. The app reads the program again with its own reader, which knows every rule.
const MISTAKES: readonly { pattern: RegExp; fix: string }[] = [
  {
    // `let` only in a for loop's head, like `for (let i = 0; …`.
    pattern: /\b(const|var)\s|(^|[^(])\blet\s/m,
    fix: `variables (const, let, var) are not part of the language: write every number out where it is used, or ${BOX}`,
  },
  {
    pattern: /\bfunction\s+(?!stack\d+\s*\(\s*mouse\s*\))\w*\s*\(/,
    fix: 'functions of your own are not part of the language: write the blocks out where they are used; every function is async function stackN(mouse)',
  },
];

// A loop's head, like `for (let i = 0; i < mouse.get('n'); i++) `, with its counter's name.
const LOOP_HEAD = /\bfor\s*\(\s*let\s+(\w+)[^\n{]*/g;
// A word used as a value, not the name of a field, like `octave: 4`, or of a method.
const VALUE_WORD = /(?<![\w.])\w+(?!\w|\s*:)/g;

// The counter of a loop used anywhere but in its head, like setHeading(i * 15).
function usedCounter(bare: string): string | undefined {
  const names = ['i', 'j', 'k', ...[...bare.matchAll(LOOP_HEAD)].map((head) => head[1] ?? '')];
  const inside = new Set(bare.replace(LOOP_HEAD, '').match(VALUE_WORD));
  const used = names.find((name) => inside.has(name));
  return (
    used && `the loop counter ${used} can only count, never be used in a value or a test: ${BOX}`
  );
}

// Two blocks in one stack that are each the only block of theirs, like whenClicked inside start.
function crowdedStack(bare: string, topMethods: readonly string[]): string | undefined {
  for (const stack of bare.split(/\basync function\b/)) {
    const [first, second] = [...stack.matchAll(/\bmouse\.(\w+)\(/g)]
      .map((call) => call[1] ?? '')
      .filter((method) => topMethods.includes(method));
    if (first === undefined || second === undefined) continue;
    return `${first} and ${second} are in one function, but each is the only block of its own stack: give ${second} an async function of its own, with no start block around it`;
  }
  return undefined;
}

/** What is wrong with a program, in words for the model to fix it all at once, or undefined when none of the common
 * mistakes is in it. `topMethods` are the blocks that are each the only block of their own stack, like `start`. */
export function codeProblem(code: string, topMethods: readonly string[]): string | undefined {
  // Words in comments and text, like '// let it ring', are not code.
  const bare = code.replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
  const problems = [
    ...MISTAKES.filter(({ pattern }) => pattern.test(bare)).map(({ fix }) => fix),
    usedCounter(bare),
    crowdedStack(bare, topMethods),
  ].filter((problem) => problem !== undefined);
  return problems.length === 0 ? undefined : problems.join('. Also, ');
}
