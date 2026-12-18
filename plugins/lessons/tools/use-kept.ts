import { useCallback, useRef, useState } from 'react';
import type { ToolWindow } from '@rbs/plugin-api';
import { readKept } from '../read-kept';
import type { Kept } from '../read-kept';

/** Makes the next kept value from the one before. Giving back the same value changes nothing. */
export type ChangeKept = (makeNext: (kept: Kept) => Kept) => void;

/** The learner's progress and journal, read once from what the tool kept, and a way to change and keep them. */
export function useKept(toolWindow: ToolWindow): [Kept, ChangeKept] {
  const [kept, setKept] = useState(() => readKept(toolWindow.saved));
  // A change from a project listener must build on the newest value, not the one its render saw.
  const latest = useRef(kept);
  const change: ChangeKept = useCallback(
    (makeNext) => {
      const next = makeNext(latest.current);
      if (next === latest.current) return;
      latest.current = next;
      setKept(next);
      toolWindow.save(next);
    },
    [toolWindow],
  );
  return [kept, change];
}
