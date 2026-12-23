/** Which cells are on, row by row: the top row is the highest pitch and drums come last, each column one 1/8 note. */
export type Cells = boolean[][];

/** One note of the grid: its row, the column it starts in, and how many columns it lasts. */
export type GridNote = { row: number; start: number; length: number };

/** A grid with every cell off. */
export function emptyCells(rows: number, columns: number): Cells {
  return Array.from({ length: rows }, () => Array.from({ length: columns }, () => false));
}

/** The same cells with one switched on or off. */
export function toggleCell(cells: Cells, row: number, column: number): Cells {
  return cells.map((cellsInRow, rowIndex) =>
    rowIndex !== row
      ? cellsInRow
      : cellsInRow.map((isOn, columnIndex) => (columnIndex === column ? !isOn : isOn)),
  );
}

/** The cells with this many columns: columns that still fit keep their cells, new ones are off. */
export function resizeCells(cells: Cells, columns: number): Cells {
  return cells.map((cellsInRow) =>
    Array.from({ length: columns }, (_unused, column) => cellsInRow[column] ?? false),
  );
}

// Neighbouring cells that are on join into one longer note.
function notesInRow(cellsInRow: readonly boolean[], row: number): GridNote[] {
  const notes: GridNote[] = [];
  cellsInRow.forEach((isOn, column) => {
    if (!isOn) return;
    const last = notes.at(-1);
    if (last !== undefined && last.start + last.length === column) last.length += 1;
    else notes.push({ row, start: column, length: 1 });
  });
  return notes;
}

/** Every note of the grid, row by row from the top, each row's notes in time order. */
export function findNotes(cells: Cells): GridNote[] {
  return cells.flatMap((cellsInRow, row) => notesInRow(cellsInRow, row));
}
