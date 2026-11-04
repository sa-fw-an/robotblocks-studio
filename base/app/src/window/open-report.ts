import { isList, isPlainObject } from '@rbs/plugin-api';
import type { Kernel } from '@rbs/kernel';
import type { PlainValue } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { fillWords } from './language-files';

/** One thing the open check found, as the report needs it: its kind, and the plugin or file it is about (05 §6). */
export type ReportedProblem = { kind: string; plugin?: string; name?: string };

/** What the open check found in the project just opened or pasted, until the user closes it (05 §6). */
export type OpenReport = {
  read: () => readonly ReportedProblem[];
  readPluginLines: () => readonly string[];
  subscribe: (listener: () => void) => () => void;
  /** Shows these problems in place of the last ones, without a plugin's lines. An empty list hides the report. */
  show: (problems: readonly ReportedProblem[]) => void;
  /** Adds a file opener's own lines under the report's lines (05 §11.3). */
  showPluginLines: (lines: readonly string[]) => void;
};

function textOrNothing(value: PlainValue | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

// Messages carry plain data, so the problems are read back field by field (05 §5).
function readProblems(data: PlainValue): ReportedProblem[] {
  if (!isPlainObject(data) || !isList(data.problems)) return [];
  return data.problems.flatMap((problem) => {
    if (!isPlainObject(problem) || typeof problem.kind !== 'string') return [];
    const plugin = textOrNothing(problem.plugin);
    return [{ kind: problem.kind, plugin, name: textOrNothing(problem.name) }];
  });
}

/** Makes the open report. Every opened or merged project replaces it, so a clean project hides an old report. */
export function makeOpenReport(messages: Pick<Kernel['messages'], 'on'>): OpenReport {
  let problems: readonly ReportedProblem[] = [];
  let pluginLines: readonly string[] = [];
  const listeners = new Set<() => void>();
  function tellListeners(): void {
    for (const listener of listeners) listener();
  }
  function show(newProblems: readonly ReportedProblem[]): void {
    problems = newProblems;
    pluginLines = [];
    tellListeners();
  }
  // The opener made the blocks that no plugin here has, so its lines say better what they are (05 §11.3).
  // A plugin that is off but can be turned on is still offered with the report.
  function showPluginLines(newLines: readonly string[]): void {
    problems = problems.filter((problem) => problem.kind !== 'missingPlugin');
    pluginLines = newLines;
    tellListeners();
  }
  for (const name of ['program.opened', 'program.merged']) {
    messages.on(name, (message) => {
      show(readProblems(message.data));
    });
  }
  return {
    read: () => problems,
    readPluginLines: () => pluginLines,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    show,
    showPluginLines,
  };
}

// Each line of the report: a text key and what fills it in. Lines with the same key and fill-ins are counted together.
type Line = { key: string; fillIns: Record<string, string> };

// Repairs are counted together: a child needs to know the project changed, not each broken link (09 §10.2).
function lineFor(problem: ReportedProblem, pluginTitle: (plugin: string) => string): Line {
  const plugin = problem.plugin === undefined ? '' : pluginTitle(problem.plugin);
  switch (problem.kind) {
    case 'missingPlugin':
      return { key: 'needsPlugin', fillIns: { plugin } };
    case 'unknownBlock':
    case 'unknownMouth':
      return { key: 'unknown', fillIns: {} };
    case 'newerPlugin':
    case 'upgradeFailed':
      return { key: problem.kind, fillIns: { plugin } };
    case 'tooManyBlocks':
      return { key: 'tooManyBlocks', fillIns: {} };
    case 'missingAsset':
      return { key: 'missingAsset', fillIns: { name: problem.name ?? '' } };
    default:
      return { key: 'fixed', fillIns: {} };
  }
}

// Only these lines count blocks or problems, so they have words for one and for many.
const COUNTED_KEYS = ['fixed', 'needsPlugin', 'unknown'];

function wordsFor(line: Line, count: number, findText: FindText): string {
  if (!COUNTED_KEYS.includes(line.key)) {
    return fillWords(findText(`window.openReport.${line.key}`), line.fillIns);
  }
  const key = `window.openReport.${line.key}${count === 1 ? 'One' : 'Many'}`;
  return fillWords(findText(key), { ...line.fillIns, count });
}

/** The report in plain words, one sentence per kind of problem, like "1 block needs the Paint plugin." (05 §6). */
export function describeOpenReport(
  problems: readonly ReportedProblem[],
  findText: FindText,
  pluginTitle: (plugin: string) => string,
): string[] {
  const counts = new Map<string, { line: Line; count: number }>();
  for (const problem of problems) {
    const line = lineFor(problem, pluginTitle);
    const id = JSON.stringify(line);
    const counted = counts.get(id) ?? { line, count: 0 };
    counts.set(id, { line, count: counted.count + 1 });
  }
  return [...counts.values()].map(({ line, count }) => wordsFor(line, count, findText));
}
