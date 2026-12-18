/** Why a line can't take a breakpoint, as a text key, or undefined when it can. Lines count from 1. */
function breakpointProblem(
  text: string,
  line: number,
  breakpoints: ReadonlySet<number>,
): string | undefined {
  const written = text.split('\n')[line - 1]?.trim() ?? '';
  // Only a whole statement or the start of a block can pause, as a line that ends with `;` or `{`.
  if (!written.endsWith(';') && !written.endsWith('{')) return 'breakpoints.notStatement';
  // Two breakpoints side by side would pause twice in a row for nothing.
  if (breakpoints.has(line - 1) || breakpoints.has(line + 1)) return 'breakpoints.nextToAnother';
  return undefined;
}

/** The breakpoints after a press beside `line`: an existing one goes, a new one comes if the line can take it. */
export function toggleBreakpoint(
  text: string,
  line: number,
  breakpoints: ReadonlySet<number>,
): { breakpoints: Set<number>; problem?: string } {
  const next = new Set(breakpoints);
  if (next.delete(line)) return { breakpoints: next };
  const problem = breakpointProblem(text, line, breakpoints);
  if (problem === undefined) next.add(line);
  return { breakpoints: next, problem };
}
