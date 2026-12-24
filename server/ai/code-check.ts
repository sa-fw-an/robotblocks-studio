// The mistakes models make most often in the app's code language, each with the words that tell the
// model how to fix it. The app reads the program again with its own reader, which knows every rule.
const MISTAKES: readonly { pattern: RegExp; fix: string }[] = [
  {
    // `let` only in a for loop's head, like `for (let i = 0; …`.
    pattern: /\b(const|var)\s|(^|[^(])\blet\s/m,
    fix: 'variables (const, let, var) are not part of the language: write every number out where it is used',
  },
  {
    pattern: /\bfunction\s+(?!stack\d+\s*\(\s*mouse\s*\))\w*\s*\(/,
    fix: 'functions of your own are not part of the language: write the blocks out where they are used; every function is async function stackN(mouse)',
  },
  {
    // The loop counter in a value, like setHeading(i * 15), but not the loop's own head.
    pattern: /^(?![ \t]*for\s*\().*[(,*+\-/%]\s*[ijk]\s*[,)*+\-/%]/m,
    fix: 'the loop counter (i, j or k) can only count, never be used in a value: turn or move a fixed step inside the loop instead, like right(15)',
  },
];

// A shape drawn at a new place comes out turned when the stack never faced the turtle anywhere.
const FILL_WITHOUT_HEADING =
  'a filled shape after setXY has no setHeading before it, so it comes out turned: start every shape with penUp, setXY, setHeading (0 to go up from its bottom left corner), penDown';

function hasTurnedFill(bare: string): boolean {
  return bare.split(/\basync function\b/).some((stack) => {
    const firstFill = stack.search(/\.fill\(/);
    if (firstFill === -1 || !stack.slice(firstFill).includes('.forward(')) return false;
    const before = stack.slice(0, firstFill);
    return before.includes('.setXY(') && !/\.(setHeading|right|left)\(/.test(before);
  });
}

/** What is wrong with a program, in words for the model to fix it, or undefined when none of the
 * common mistakes is in it. */
export function codeProblem(code: string): string | undefined {
  // Words in comments and text, like '// let it ring', are not code.
  const bare = code.replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
  const mistake = MISTAKES.find(({ pattern }) => pattern.test(bare))?.fix;
  return mistake ?? (hasTurnedFill(bare) ? FILL_WITHOUT_HEADING : undefined);
}
