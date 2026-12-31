# phrase-maker plugin

The Phrase maker tool. A grid of pitches, drums and turtle drawings (rows) by notes (columns): mark cells to build a melody, hear it, and save it as an action of `music.note` blocks.

The `phrase-maker` block sits in the Tool blocks palette. Clicking it opens the grid, set up by the blocks in its mouth:

- `music.pitch`, `music.hertz` and `drums.play-drum` each add a row;
- the turtle's `forward`, `back`, `right`, `left`, `set-heading`, `arc`, `set-xy` and pen blocks (`set-color`, `set-shade`, `set-hue`, `set-grey`, `set-translucency`, `set-pen-size`) each add a drawing row;
- `music.rhythm` adds its count of columns; `music.tuplet` and `music.simple-tuplet` add tuplet columns. One count gives at most 1,000;
- `logic.repeat` with a plain number adds the columns inside it that many times, at most 256
  columns a repeat, so repeats inside repeats can't freeze the page. Rows come only
  from the tool block's own mouth, where changing a row writes it back;
- `logic.print` turns the lyrics row on.

Plugged value blocks are skipped. Without rows or columns, the defaults fill in: ti, la, sol, mi and re 4, a snare drum, six 1/4 notes and a 1/2 note.

The palette also offers two ready Phrase makers (`templates.ts`): `c-major` and `g-major`, a tool block holding that scale's eight pitches, from the top note down, and a `music.rhythm` of eight 1/4 notes.

The window follows the tool recipe. **Play** is the main action, first; it turns into Stop while the grid plays. **Save as action** follows it. The ⋯ menu holds Sort, Clear, Show lyrics or Hide lyrics, and Export. The grid fills the window: its note columns widen to fill its width, keeping their lengths in proportion, and its rows share its height; a window too small for every row scrolls, showing only whole rows. A marked cell takes its row's block colour. The status line says how many rows, notes and marked cells the grid has, which note is playing, or that the tool block was deleted. In the tools list it is under Make music, in the pitch blocks' colour.

Inside the tool, rows are added (pitch, hertz, drum, drawing, pen), changed with pickers and removed; a new row goes under the last row of its kind, or else under the last pitch, or else at the top. A drag across the cells paints them (`tools/use-paint.ts`): the first cell says whether the stroke marks or unmarks, and the whole stroke is kept once, when it ends. A finger holds for a moment first, since a quick drag scrolls the grid. The arrow keys move around the grid, Space marks the focused note, and Shift with the arrow keys paints.

Dragging the end of a note value, or the end of a marked cell with a mouse, changes that note's length to the nearest plain or dotted note value (`tools/note-end.tsx`); the notes after it move. The + and - keys on a cell or a note value do the same, one value at a time. A tuplet's notes keep their length. Show lyrics, in the ⋯ menu, shows a box under each note; saving ends each note with a `logic.print` of its words.

A picked note can be split in 2 or 3, or into any number of parts from 2 to 10, joined with the next note, added after, removed or duplicated. A split into 2, 4 or 8 gives plain shorter notes; any other number gives a tuplet: that many equal notes in the time of the note, like five 1/20 notes in a 1/4. Each part keeps the marks, and the first keeps the words. A tuplet is the shortest run of tuplet notes that fills a plain note value, like three 1/12 notes in a 1/4. Duplicating a note of a tuplet copies the whole tuplet, so every tuplet still fills its time. A plain note can change its length to 1, 1/2, 1/4, 1/8, 1/16 or 1/32, plain or dotted, and keeps its marks. A note of a tuplet can't: its tuplet's count changes it instead, from 2 to 10 notes in the same time. New notes come empty; before notes are taken away, the tool says how many of them have marks. A count of 2, 4 or 8 gives plain notes. Like split and join, these changes stay in the tool until it saves.

Saving writes each pitch in letters spelled for the project's key setting, through music's `music.key` service: B♭ in F major, not la♯ or A♯. The tool previews a row's solfège as fixed do, and a letter sounds the same with movable do on or off, so the saved action plays what the tool played. When the tool block names an instrument, the action holds its notes inside a `music.set-instrument` of it; without one, the action plays on the instrument set where it is called. The action can play anywhere, so the key setting is the only key the tool can know. The rows in the tool block's mouth keep their own names until the row editor changes them. On screen and in the exported page, a pitch row is named as it is saved, spelled for the project's key, in the person's pitch names (`music.key`): a row typed la♯ 4 shows ti♭ 4 in F major. A name music can't read shows as typed. A changed key shows straight away (`listenToKeyChanges`).

The row editor picks a pitch row's pitch from one list of the 12 pitches of its octave, each named as the grid names it, and an octave box. The octave is the written one: C♭ 4 sounds as B3 but is in octave 4, and its list runs from C♭ 4 to B♭ 4. Picking a pitch or an octave writes the row in letters spelled for the key, so the editor, the grid and the saved blocks agree. A name music can't read is listed first, as typed, until a pitch is picked.

Opened from a tool block, adding, changing, removing or sorting a row also changes the blocks in that block's mouth: one edit step per action, so one undo takes it back, and opening the tool again shows the same rows. The rows match the row blocks in order; other blocks, like rhythms, stay where they are. A new row block goes under the last one, or at the top of the mouth. A number box counts when Enter is pressed or the focus leaves it, so typing makes one step. Opened from the tools list without a tool block, row changes stay in the tool.

The open tool follows its tool block. When the row blocks in its mouth change for another reason, like an undo or redo in the workspace or an edit to the blocks, the grid takes the new rows: marks stay on rows still there (the same pitch, hertz, drum or drawing), a removed row's marks go, and a new row starts empty. The notes and lyrics stay, and nothing is written back. If the tool block is deleted, the status line says so and the tool keeps its rows, as when it opens from the tools list.

The grid is kept in the project for its tool block (`toolWindow.saveWork`), so closing it and opening it again from the same tool block, or reloading the page, brings back the notes, the marked cells and the lyrics. When the block's rows have changed since, marks stay on the rows still there (the same pitch, hertz, drum or drawing) and a removed row's marks go, as when the open tool follows its tool block. When the note values the block's rhythms set up have changed, the notes before and after the change stay as they were, a note whose length changed keeps its marks and words, and a new note starts empty. Each tool block keeps its own grid. Without a tool block, the rows are kept with the grid too, so added and changed rows come back.

The parts, each in its own file:

- `grid.ts`, `paint-cells.ts`, `column-edits.ts`, `sort-rows.ts`: the grid model, plain data and plain functions;
- `drawing-rows.ts`: the drawing blocks a drawing row can be, with their starting numbers;
- `read-setup.ts`: the tool block's blocks into a grid;
- `saved-grid.ts`: the grid the tool window keeps, and reading it back;
- `write-blocks.ts`: the grid into one edit step, so one undo takes a save back;
- `write-rows.ts`: the rows into the tool block's mouth, as one edit step;
- `playback.ts`: the preview, through the `sound` service, at the project's tempo (from music's `music.tempo` service). Pitch rows play on the instrument of the first `music.set-instrument` in the tool block's mouth, or the electronic synth without one;
- `export-grid.ts`: the grid as a small web page;
- `templates.ts`: the palette's C major and G major Phrase makers;
- `tools/`: the window's view; `phrase-actions.ts` holds its actions and status words, `use-stretch.ts` widens the columns to fill, and the arrow keys move the focus with `cellAfterKey` from `@rbs/plugin-api`.

## Needs

- `tools`: its block sits in the Tool blocks palette.
- `sound`: Play books the columns with `playPreview`; a clicked cell plays with `playNow` and `hitNow`.
- `music`: the saved blocks are its note, pitch and rest blocks; `music.pitches` reads the pitch rows and `music.key` spells and names the saved pitches.
- `logic`: the saved phrase is a `logic.action`.
- `drums` (optional): drum rows, and their names (`drums.names`). With drums off, drum blocks make no rows.
- `turtle` (optional): drawing and pen rows. With the turtle off, drawing blocks make no rows.

## Services it gives

None.

## Messages it sends

None.
