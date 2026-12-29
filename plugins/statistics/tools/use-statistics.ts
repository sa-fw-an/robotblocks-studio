import { useEffect, useState } from 'react';
import type { EndReason, PluginApi, Project } from '@rbs/plugin-api';
import type { MusicSettingsService } from '../../music/services';
import { countBlocksByPlugin, countBlocksOfPalette } from '../block-counts';
import type { PluginBar } from '../block-counts';
import { readMoveStats } from '../move-stats';
import type { MoveStats } from '../move-stats';
import type { Meter } from '../duplets';
import { readNoteStats } from '../note-stats';
import type { NoteStats } from '../note-stats';
import { scoreRubric } from '../rubric-scores';
import type { RubricScore } from '../rubric-scores';

/** What one silent run of the project played and drew, and how it ended. */
export type PlayedStats = {
  notes: NoteStats;
  moves: MoveStats;
  // The run time the last thread reached, in seconds.
  seconds: number;
  endReason: EndReason;
};

/** Everything the tool shows. `played` is undefined while the silent run is still going. */
export type Statistics = {
  bars: PluginBar[];
  // How many blocks from the Ornament palette the project uses.
  ornamentCount: number;
  rubric: RubricScore[];
  played: PlayedStats | undefined;
};

const ORNAMENT_PALETTE = 'music.ornament';

// A palette's full name: a block's own plugin's palette is named short, another plugin's in full.
function paletteLookup(api: PluginApi): (blockName: string) => string | undefined {
  const palettes = new Map<string, string>();
  for (const { name, definition } of api.blocks.list()) {
    const plugin = name.split('.')[0] ?? name;
    const { palette } = definition;
    palettes.set(name, palette.includes('.') ? palette : `${plugin}.${palette}`);
  }
  return (blockName) => palettes.get(blockName);
}

// The area a block counts for is the one its palette names.
function areaLookup(
  api: PluginApi,
  paletteOf: (blockName: string) => string | undefined,
): (blockName: string) => string | undefined {
  const areas = new Map(api.palettes.list().map(({ name, definition }) => [name, definition.area]));
  return (blockName) => areas.get(paletteOf(blockName) ?? '');
}

// With music off, no note plays, so any meter will do.
const COMMON_TIME: Meter = { beatsPerBar: 4, beatValue: { top: 1, bottom: 4 } };

function startingMeter(api: PluginApi): Meter {
  const settings = api.services.find<MusicSettingsService>('music.settings');
  return settings?.startingMusic().meter ?? COMMON_TIME;
}

// What the project's blocks say without playing it.
function countBlocks(api: PluginApi, project: Project): Omit<Statistics, 'played'> {
  const paletteOf = paletteLookup(api);
  return {
    bars: countBlocksByPlugin(project, (plugin) => api.text.pluginTitle(plugin)),
    ornamentCount: countBlocksOfPalette(project, ORNAMENT_PALETTE, paletteOf),
    rubric: scoreRubric(project, areaLookup(api, paletteOf)),
  };
}

/** A program with `forever` is cut here, as the exporters cut it. */
export const LONGEST_SECONDS = 600;

/** Counts the project's blocks at once, then plays it silently to count what it played; again on each refresh. */
export function useStatistics(api: PluginApi): { statistics: Statistics; refresh: () => void } {
  const [refreshCount, setRefreshCount] = useState(0);
  const [statistics, setStatistics] = useState<Statistics>({
    bars: [],
    ornamentCount: 0,
    rubric: [],
    played: undefined,
  });
  useEffect(() => {
    // A newer count, or closing the window, makes this one's answer too late to show.
    let isLatest = true;
    const project = api.program.read();
    const counted = countBlocks(api, project);
    setStatistics({ ...counted, played: undefined });
    void api.engine.renderHeadless(project, { maxTime: LONGEST_SECONDS }).then((render) => {
      if (!isLatest) return;
      const notes = readNoteStats(render.messages, startingMeter(api));
      const moves = readMoveStats(render.messages);
      const { endTime, endReason } = render;
      setStatistics({ ...counted, played: { notes, moves, seconds: endTime, endReason } });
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
