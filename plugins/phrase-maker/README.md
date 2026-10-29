# phrase-maker plugin

The Phrase Maker tool, from v3's `widgets/phrasemaker.js`. A grid of pitches and drums (rows) by notes (columns): mark cells to build a melody, hear it, and save it as an action of `music.note` blocks.

The `phrase-maker` block sits in the Tools palette. Clicking it opens the grid, set up by the blocks in its mouth:

- `music.pitch`, `music.hertz` and `drums.play-drum` each add a row;
- `music.rhythm` adds its count of columns; `music.tuplet` and `music.simple-tuplet` add tuplet columns.

Plugged value blocks are skipped. Without rows or columns, v3's defaults fill in: ti, la, sol, mi and re 4, a snare drum, six 1/4 notes and a 1/2 note.

The parts, each in its own file:

- `grid.ts`, `sort-rows.ts`: the grid model, plain data and plain functions;
- `read-setup.ts`: the tool block's blocks into a grid;
- `write-blocks.ts`: the grid into one edit step, so one undo takes a save back;
- `playback.ts`: the preview, through the `sound` service, at the project's tempo (from music's `music.tempo` service);
- `export-grid.ts`: the grid as a small web page;
- `tools/`: the window's view.

## Needs

- `tools`: its block sits in the Tools palette.
- `sound`: the preview plays through `playNow` and `hitNow`.
- `music`: the saved blocks are music blocks.
- `logic`: the saved phrase is a `logic.action`.
- `drums` (optional): drum rows. With drums off, drum blocks make no rows.

## Services it gives

None.

## Messages it sends

None.
