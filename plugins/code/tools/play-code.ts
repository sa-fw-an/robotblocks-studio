import type { BlockId, PluginApi } from '@rbs/plugin-api';
import { makeCodeRun, pauseBlocks } from '../code-run';
import type { LineProblem } from '../make-blocks';
import type { CodeConsole } from './use-code-console';

/** What a run of the edited code needs: the console, where to keep its block lines, and how to mark a problem. */
export type PlayParts = {
  api: PluginApi;
  output: CodeConsole;
  setRunLines: (lines: Map<BlockId, number>) => void;
  showProblem: (problem: LineProblem) => void;
};

// A breakpoint on a line with no block, like a function's first line, can't pause anything.
function noteLinesWithNoBlock(
  parts: PlayParts,
  lines: Map<BlockId, number>,
  breakpoints: ReadonlySet<number>,
) {
  const blockLines = new Set(lines.values());
  for (const line of breakpoints) {
    if (blockLines.has(line)) continue;
    const words = parts.api.text.find('console.noBlock').replace('{line}', String(line));
    parts.output.add({ kind: 'note', words, line });
  }
}

/** Plays the edited code without changing the project: read into blocks of its own, paused at its breakpoints. A problem goes to the console instead. */
export async function playCode(
  parts: PlayParts,
  text: string,
  breakpoints: ReadonlySet<number>,
): Promise<void> {
  const { api, output } = parts;
  const made = makeCodeRun(api, text);
  if ('problem' in made) {
    parts.showProblem(made.problem);
    output.add({ kind: 'problem', words: made.problem.words, line: made.problem.line });
    return;
  }
  parts.setRunLines(made.lines);
  noteLinesWithNoBlock(parts, made.lines, breakpoints);
  const hasStarted = await api.tools.playProject(made.project, {
    pauseAt: pauseBlocks(made, breakpoints),
  });
  if (!hasStarted) output.add({ kind: 'note', words: api.text.find('console.nothingPlays') });
}
