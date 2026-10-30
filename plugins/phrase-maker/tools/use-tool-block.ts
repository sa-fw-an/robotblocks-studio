import { useEffect, useRef, useState } from 'react';
import type { BlockId, PluginApi } from '@rbs/plugin-api';
import { replaceRows, rowKey } from '../grid';
import type { Grid, GridRow } from '../grid';
import { listenToProjectChanges } from '../project-changes';
import { readSetup } from '../read-setup';
import type { OptionalPlugins } from '../read-setup';

function isSameRows(first: readonly GridRow[], second: readonly GridRow[]): boolean {
  if (first.length !== second.length) return false;
  return first.every((row, index) => {
    const other = second[index];
    return other !== undefined && rowKey(row) === rowKey(other);
  });
}

type ToolBlockSetup = {
  api: PluginApi;
  openedFrom: BlockId | undefined;
  plugins: OptionalPlugins;
  // The grid's rows when the window opened, read from the tool block.
  firstRows: readonly GridRow[];
  // Changes the grid to take the tool block's new rows. It must stay the same function between draws.
  takeRows: (change: (grid: Grid) => Grid) => void;
};

/** Follows the tool block the window opened from: when its rows change from outside, like an undo, the grid takes them. */
export function useToolBlock({ api, openedFrom, plugins, firstRows, takeRows }: ToolBlockSetup) {
  const { hasDrums, hasTurtle } = plugins;
  // The rows the block held when the grid last matched it: read from it, or written into it by the tool.
  const seenRows = useRef(firstRows);
  const [isLinked, setIsLinked] = useState(
    () => openedFrom === undefined || api.program.read().blocks[openedFrom] !== undefined,
  );
  useEffect(() => {
    if (openedFrom === undefined) return;
    return listenToProjectChanges(() => {
      const project = api.program.read();
      const isThere = project.blocks[openedFrom] !== undefined;
      setIsLinked(isThere);
      // A deleted tool block leaves the rows in the tool, as when it opens from Settings.
      if (!isThere) return;
      const rows = readSetup(project, openedFrom, { hasDrums, hasTurtle }).rows;
      if (isSameRows(rows, seenRows.current)) return;
      seenRows.current = rows;
      takeRows((grid) => replaceRows(grid, rows));
    });
  }, [api, openedFrom, hasDrums, hasTurtle, takeRows]);
  // The tool's own write is already in the grid, so hearing about it must not change the grid again.
  const noteWritten = (rows: readonly GridRow[]) => {
    seenRows.current = rows;
  };
  return { isLinked, noteWritten };
}
