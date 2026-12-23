import { useState } from 'react';
import type { BlockId, PluginApi, ToolProps } from '@rbs/plugin-api';
import type { DrumsNamesService } from '../../drums/services';
import type { MusicKeyService, MusicPitchesService } from '../../music/services';
import type { ToolsService } from '../../tools/services';
import { findNotes } from '../grid-notes';
import { readSetupRows } from '../setup-rows';
import { saveNotes } from '../write-blocks';
import type { Row } from '../write-blocks';
import type { Picture } from '../scan-picture';
import { useGrid } from './use-grid';
import { useScanPicture } from './use-scan-picture';
import { useSweepPlayer } from './use-sweep-player';

// One row for each note of the key, from its tonic up to the tonic an octave higher.
const KEY_ROW_COUNT = 8;

// The pitch and drum blocks in the tool block's mouth, else the key's notes. The highest pitch is the top row, as on a staff.
function startingRows(api: PluginApi, toolBlock: BlockId | undefined): Row[] {
  const setup = api.services.get<ToolsService>('tools').listSetup(api.program.read(), toolBlock);
  const hasDrums = api.services.find<DrumsNamesService>('drums.names') !== undefined;
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  const rows = readSetupRows(setup, pitches, hasDrums);
  if (rows.length > 0) return rows;
  return api.services.get<MusicKeyService>('music.key').scaleNotes(KEY_ROW_COUNT).toReversed();
}

type Grid = ReturnType<typeof useGrid>;

// While the eye dropper is on, a press on a cell picks the background instead of switching the cell.
function useEyeDropper(grid: Grid, pixels: Picture | undefined, say: (key: string) => void) {
  const [isPicking, setIsPicking] = useState(false);
  return {
    isPicking,
    setIsPicking,
    toggle: (row: number, column: number) => {
      if (!isPicking || pixels === undefined) {
        grid.toggle(row, column);
        return;
      }
      grid.pickBackground(pixels, row, column);
      setIsPicking(false);
      say('backgroundPicked');
    },
  };
}

/** The Lego Scanner's grid, picture and player, and everything its buttons can do. */
export function useScanner(props: ToolProps) {
  const { api, toolWindow } = props;
  const [rows] = useState(() => startingRows(api, toolWindow.openedFrom));
  const [message, setMessage] = useState('noPicture');
  const say = (key: string) => {
    setMessage(key);
    api.announce(key);
  };
  const player = useSweepPlayer(api);
  const grid = useGrid(props, rows.length, player.stop);
  const scanned = useScanPicture(api, grid, say);
  const dropper = useEyeDropper(grid, scanned.seen, say);

  return {
    ...grid,
    ...scanned,
    rows,
    message,
    say,
    player,
    ...dropper,
    changeColumns: (columns: number) => {
      grid.changeColumns(columns, scanned.seen);
    },
    play: () => {
      player.play(findNotes(grid.cells), rows, grid.columnCount);
    },
    save: () => {
      const notes = findNotes(grid.cells);
      saveNotes(api, { notes, columnCount: grid.columnCount }, rows, toolWindow.openedFrom);
      toolWindow.setUnsavedWork(false);
      say('saved');
    },
  };
}

/** Everything the scanner's parts can read and do. */
export type Scanner = ReturnType<typeof useScanner>;
