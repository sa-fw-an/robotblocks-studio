import { useMemo, useSyncExternalStore } from 'react';
import type { BlockId, PluginApi } from '@rbs/plugin-api';
import { makeCodeShapes } from '../code-shapes';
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

/** The code's lines and the top of each stack it was written from, in order. */
type WrittenCode = { lines: CodeLine[]; tops: BlockId[] };

/** The project's code, written again after every change, undo and redo included. */
export function useCodeLines(api: PluginApi): WrittenCode {
  const count = useSyncExternalStore(listen, () => changeCount);
  // Writing the code walks every block, so it is done again only when the count of changes moves.
  return useMemo(() => {
    const project = api.program.read();
    const lines = writeCode(project, makeCodeShapes(api.blocks), api.text.find('cantShow'));
    return { lines, tops: project.stacks.map((stack) => stack.top) };
  }, [api, count]);
}
