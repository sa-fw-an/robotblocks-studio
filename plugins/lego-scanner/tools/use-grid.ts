import { useState } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import type { Cells } from '../grid-notes';
import { emptyCells, resizeCells, toggleCell } from '../grid-notes';
import type { Picture } from '../scan-picture';
import { cellFamily, scanPicture } from '../scan-picture';

const STARTING_COLUMNS = 16;

/** The grid's cells and its number of columns. Every change marks unsaved work, and all but a rescan stop the player. */
export function useGrid({ api, toolWindow }: ToolProps, rowCount: number, stopPlayer: () => void) {
  const [columnCount, setColumnCount] = useState(STARTING_COLUMNS);
  const [cells, setCells] = useState(() => emptyCells(rowCount, STARTING_COLUMNS));
  // The background colour family picked with the eye dropper; until then the scan finds it.
  const [background, setBackground] = useState<string | undefined>(undefined);

  const changeCells = (changed: Cells) => {
    stopPlayer();
    setCells(changed);
    toolWindow.setUnsavedWork(true);
  };
  const scanned = (pixels: Picture, columns: number, picked = background) =>
    scanPicture(pixels, { rows: rowCount, columns }, picked);

  return {
    cells,
    columnCount,
    // A new picture has its own background, so the scan finds it again.
    scan: (pixels: Picture) => {
      setBackground(undefined);
      changeCells(scanned(pixels, columnCount, undefined));
    },
    // The same scene again, like the next frame of the live camera: the picked background stays and Play goes on.
    rescan: (pixels: Picture) => {
      setCells(scanned(pixels, columnCount));
      toolWindow.setUnsavedWork(true);
    },
    // The eye dropper: this cell's colour is the background, and the picture is scanned again.
    pickBackground: (pixels: Picture, row: number, column: number) => {
      const picked = cellFamily(pixels, { rows: rowCount, columns: columnCount }, row, column);
      setBackground(picked);
      changeCells(scanned(pixels, columnCount, picked));
    },
    // With a picture the grid is scanned again; without one, the cells that still fit are kept.
    changeColumns: (columns: number, pixels: Picture | undefined) => {
      setColumnCount(columns);
      changeCells(pixels === undefined ? resizeCells(cells, columns) : scanned(pixels, columns));
    },
    clear: () => {
      changeCells(emptyCells(rowCount, columnCount));
    },
    toggle: (row: number, column: number) => {
      changeCells(toggleCell(cells, row, column));
      api.announce(cells[row]?.[column] === true ? 'noteOff' : 'noteOn');
    },
  };
}
