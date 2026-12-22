import type { Change, EditStep } from '@rbs/plugin-api';

// A tool that saved its data many times needs only the first `before` and the last `after`.
function withoutMiddleSaves(changes: readonly Change[]): Change[] {
  const kept: Change[] = [];
  for (const change of changes) {
    const last = kept.at(-1);
    const isSavedAgain =
      change.kind === 'setPluginData' &&
      last?.kind === 'setPluginData' &&
      last.plugin === change.plugin;
    if (isSavedAgain) kept[kept.length - 1] = { ...change, before: last.before };
    else kept.push(change);
  }
  return kept;
}

/** The undo steps with the last ones that have this label, back to `lastBefore`, joined into one. */
export function joinVisit(
  steps: EditStep[],
  label: string,
  lastBefore: EditStep | undefined,
): EditStep[] {
  const start = steps.findLastIndex((step) => step === lastBefore || step.label !== label) + 1;
  const visit = steps.slice(start);
  const first = visit[0];
  if (first === undefined) return steps;
  const changes = withoutMiddleSaves(visit.flatMap((step) => step.changes));
  return [...steps.slice(0, start), { ...first, changes }];
}
