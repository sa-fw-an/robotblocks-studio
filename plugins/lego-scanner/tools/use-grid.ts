import { useState } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import type { Cells } from '../grid-notes';
import { emptyCells, resizeCells, toggleCell } from '../grid-notes';
import type { Picture } from '../scan-picture';
import { scanPicture } from '../scan-picture';

// One row for each note of the key, from its tonic up to the tonic an octave higher.
export const ROW_COUNT = 8;
const STARTING_COLUMNS = 16;

/** The grid's cells and its number of columns. Every change stops the player and marks unsaved work. */
export function useGrid({ api, toolWindow }: ToolProps, stopPlayer: () => void) {
  const [columnCount, setColumnCount] = useState(STARTING_COLUMNS);
  const [cells, setCells] = useState(() => emptyCells(ROW_COUNT, STARTING_COLUMNS));

  const changeCells = (changed: Cells) => {
    stopPlayer();
    setCells(changed);
    toolWindow.setUnsavedWork(true);
  };
  const scanInto = (pixels: Picture, columns: number) => {
    changeCells(scanPicture(pixels, { rows: ROW_COUNT, columns }));
  };

  return {
    cells,
    columnCount,
    scan: (pixels: Picture) => {
      scanInto(pixels, columnCount);
    },
    // With a picture the grid is scanned again; without one, the cells that still fit are kept.
    changeColumns: (columns: number, pixels: Picture | undefined) => {
      setColumnCount(columns);
      if (pixels === undefined) changeCells(resizeCells(cells, columns));
      else scanInto(pixels, columns);
    },
    toggle: (row: number, column: number) => {
      changeCells(toggleCell(cells, row, column));
      api.announce(cells[row]?.[column] === true ? 'noteOff' : 'noteOn');
    },
  };
}
