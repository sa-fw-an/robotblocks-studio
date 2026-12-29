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

// A loop's head, like `for (let i = 0; i < 4; i++)`, with its counter's name.
const LOOP_HEAD = /\bfor\s*\(\s*let\s+(\w+)[^)]*\)/g;

// The counter of a loop used anywhere but in its head, like setHeading(i * 15).
function usedCounter(bare: string): string | undefined {
  const names = ['i', 'j', 'k', ...[...bare.matchAll(LOOP_HEAD)].map((head) => head[1] ?? '')];
  const inside = new Set(bare.replace(LOOP_HEAD, '').match(/\w+/g));
  const used = names.find((name) => inside.has(name));
  return (
    used && `the loop counter ${used} can only count, never be used in a value or a test: ${BOX}`
  );
}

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

// The parts of a program whose length is not the sum of its notes, or whose bars are not 4/4.
const OTHER_LENGTHS =
  /\b(for|while|if)\s*\(|mouse\.(doAction|tuplet|simpleTuplet|multiplyNoteValue|swing|dot|tie|skipNotes|duplicate|rhythm|pickup|noteSeconds)\(/;

function noteLengths(section: string): number {
  return [...section.matchAll(/\.playNote\('(\d+)(?:\/(\d+))?'/g)].reduce(
    (sum, [, over, under]) => sum + Number(over) / Number(under ?? 1),
    0,
  );
}

// An action a beat too long or short puts everything after it out of time with the other parts.
function unevenSection(code: string): string | undefined {
  if (code.includes('.setMeter(')) return undefined;
  for (const stack of code.split(/\basync function\b/)) {
    const name = /\.action\('([^']*)'/.exec(stack)?.[1];
    const bars = noteLengths(stack);
    // Close enough: thirds of a bar don't add up exactly.
    const isWhole = Math.abs(bars - Math.round(bars)) < 0.001;
    if (name === undefined || bars < 2 || isWhole || OTHER_LENGTHS.test(stack)) continue;
    return `the action '${name}' lasts ${String(bars)} bars of 4/4, so the parts go out of time: change its note values so that every bar adds up to 1`;
  }
  return undefined;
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
    hasTurnedFill(bare) ? FILL_WITHOUT_HEADING : undefined,
    unevenSection(code),
  ].filter((problem) => problem !== undefined);
  return problems.length === 0 ? undefined : problems.join('. Also, ');
}
