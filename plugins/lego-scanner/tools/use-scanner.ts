import { useState } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import type { MusicKeyService } from '../../music/services';
import { findNotes } from '../grid-notes';
import { saveNotes } from '../write-blocks';
import { ROW_COUNT, useGrid } from './use-grid';
import { usePicture } from './use-picture';
import { useSweepPlayer } from './use-sweep-player';

/** The Lego Scanner's grid, picture and player, and everything its buttons can do. */
export function useScanner(props: ToolProps) {
  const { api, toolWindow } = props;
  // The highest pitch is the top row, as on a staff.
  const [pitches] = useState(() =>
    api.services.get<MusicKeyService>('music.key').scaleNotes(ROW_COUNT).toReversed(),
  );
  const [message, setMessage] = useState('noPicture');
  const say = (key: string) => {
    setMessage(key);
    api.announce(key);
  };
  const player = useSweepPlayer(api);
  const grid = useGrid(props, player.stop);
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
      saveNotes(api, findNotes(grid.cells), pitches, grid.columnCount);
      toolWindow.setUnsavedWork(false);
      say('saved');
    },
  };
}

/** Everything the scanner's parts can read and do. */
export type Scanner = ReturnType<typeof useScanner>;
