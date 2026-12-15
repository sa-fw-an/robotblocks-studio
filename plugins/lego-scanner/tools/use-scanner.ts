import { useState } from 'react';
import type { BlockId, PluginApi, ToolProps } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService } from '../../music/services';
import type { ToolsService } from '../../tools/services';
import { findNotes } from '../grid-notes';
import { readSetupRows } from '../setup-rows';
import { saveNotes } from '../write-blocks';
import { useGrid } from './use-grid';
import { usePicture } from './use-picture';
import { useSweepPlayer } from './use-sweep-player';

// One row for each note of the key, from its tonic up to the tonic an octave higher.
const KEY_ROW_COUNT = 8;

// The pitch blocks in the tool block's mouth, else the key's notes. The highest pitch is the top row, as on a staff.
function startingRows(api: PluginApi, toolBlock: BlockId | undefined) {
  const setup = api.services.get<ToolsService>('tools').listSetup(api.program.read(), toolBlock);
  const rows = readSetupRows(setup, api.services.get<MusicPitchesService>('music.pitches'));
  if (rows.length > 0) return rows;
  return api.services.get<MusicKeyService>('music.key').scaleNotes(KEY_ROW_COUNT).toReversed();
}

/** The Lego Scanner's grid, picture and player, and everything its buttons can do. */
export function useScanner(props: ToolProps) {
  const { api, toolWindow } = props;
  const [pitches] = useState(() => startingRows(api, toolWindow.openedFrom));
  const [message, setMessage] = useState('noPicture');
  const say = (key: string) => {
    setMessage(key);
    api.announce(key);
  };
  const player = useSweepPlayer(api);
  const grid = useGrid(props, pitches.length, player.stop);
  const shown = usePicture(api, { scan: grid.scan, say });

  return {
    ...grid,
    ...shown,
    pitches,
    message,
    player,
    changeColumns: (columns: number) => {
      grid.changeColumns(columns, shown.picture?.pixels);
    },
    play: () => {
      player.play(findNotes(grid.cells), pitches, grid.columnCount);
    },
    save: () => {
      const notes = findNotes(grid.cells);
      saveNotes(api, { notes, columnCount: grid.columnCount }, pitches, toolWindow.openedFrom);
      toolWindow.setUnsavedWork(false);
      say('saved');
    },
  };
}

/** Everything the scanner's parts can read and do. */
export type Scanner = ReturnType<typeof useScanner>;
