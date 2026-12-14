import { useSyncExternalStore } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { writeCode } from '../write-code';
import type { CodeLine } from '../write-code';

// The plugin hears each project change once and counts it; each open Code window draws again.
let changeCount = 0;
const views = new Set<() => void>();

/** Counts a change to the project, or another project opening, and draws every open Code window again. */
export function countProjectChange(): void {
  changeCount += 1;
  for (const draw of views) draw();
}

function listen(draw: () => void): () => void {
  views.add(draw);
  return () => views.delete(draw);
}

/** The project's code, written again after every change, undo and redo included. */
export function useCodeLines(api: PluginApi): CodeLine[] {
  useSyncExternalStore(listen, () => changeCount);
  return writeCode(api.program.read(), api.text.find('cantShow'));
}
