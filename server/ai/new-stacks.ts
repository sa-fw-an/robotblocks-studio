// Each stack of a program as it is written, with any comment after it.
function stacksOf(code: string): string[] {
  return code.split(/(?=async function \w+)/).filter((part) => part.startsWith('async function'));
}

// A stack without its name, spaces and comment lines, so the same blocks always read the same.
function stackBody(stack: string): string {
  return stack
    .replace(/^async function \w+/, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\s/g, '');
}

/** A program to add, without the stacks the project has already: a model often writes those again beside its
 * new ones, and they would play twice. Empty when nothing in it is new. */
export function keepNewStacks(code: string, projectCode: string): string {
  const inProject = new Set(stacksOf(projectCode).map(stackBody));
  const stacks = stacksOf(code);
  const newOnes = stacks.filter((stack) => !inProject.has(stackBody(stack)));
  return newOnes.length === stacks.length ? code : newOnes.join('').trim();
}
