import { useEffect, useState } from 'react';
import type { EndReason, PluginApi } from '@rbs/plugin-api';
import { countBlocksByPlugin } from '../block-counts';
import type { PluginBar } from '../block-counts';
import { readMoveStats } from '../move-stats';
import type { MoveStats } from '../move-stats';
import { readNoteStats } from '../note-stats';
import type { NoteStats } from '../note-stats';
import { pluginTitle } from '../plugin-title';

/** What one silent run of the project played and drew, and how it ended. */
export type PlayedStats = {
  notes: NoteStats;
  moves: MoveStats;
  // The run time the last thread reached, in seconds.
  seconds: number;
  endReason: EndReason;
};

/** Everything the tool shows. `played` is undefined while the silent run is still going. */
export type Statistics = { bars: PluginBar[]; played: PlayedStats | undefined };

/** A program with `forever` is cut here, as the exporters cut it (07 §13.2). */
export const LONGEST_SECONDS = 600;

/** Counts the project's blocks at once, then plays it silently to count what it played; again on each refresh. */
export function useStatistics(api: PluginApi): { statistics: Statistics; refresh: () => void } {
  const [refreshCount, setRefreshCount] = useState(0);
  const [statistics, setStatistics] = useState<Statistics>({ bars: [], played: undefined });
  useEffect(() => {
    // A newer count, or closing the window, makes this one's answer too late to show.
    let isLatest = true;
    const project = api.program.read();
    const bars = countBlocksByPlugin(project, (plugin) => pluginTitle(api, plugin));
    setStatistics({ bars, played: undefined });
    void api.engine.renderHeadless(project, { maxTime: LONGEST_SECONDS }).then((render) => {
      if (!isLatest) return;
      const notes = readNoteStats(render.messages);
      const moves = readMoveStats(render.messages);
      const { endTime, endReason } = render;
      setStatistics({ bars, played: { notes, moves, seconds: endTime, endReason } });
      api.announce('counted');
    });
    return () => {
      isLatest = false;
    };
  }, [api, refreshCount]);
  return {
    statistics,
    refresh: () => {
      setRefreshCount((count) => count + 1);
    },
  };
}
