# lego-scanner plugin

The LEGO scanner: a photo of coloured bricks (or any coloured things on a plain background) read as
notes on a grid, to fix by hand, hear and keep as an action.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `lego-scanner` (Start, trigger `tool`): a click opens the LEGO scanner |

The `music.pitch` and `drums.play-drum` blocks in the block's mouth are the grid's rows (see below). The
palette gives the block ready-made while drums is on: do to sol 4 and a kick drum. The tools list opens it too.

## The tool

- **Play** (or Stop) comes first in the bar, then **Save as action**, **Choose a picture** and
  **Live camera** (or **Capture** while it is live). **Clear** and **Save as .png file** are in
  the ⋯ menu. The status line says how the last picture, camera or save went. After a save it says
  the action is made and that Undo takes it back.
- **Pick the background** is an eye dropper: press it, then a cell of the picture's background,
  and the picture is scanned again with that cell's colour family as the background.
- **Choose a picture** opens the browser's file picker for an image file.
- **Live camera** shows only while the `camera` plugin is on. It asks for the camera on the
  click (`camera.stream`) and shows the live video under the grid. While it is live, the grid
  reads the frame on screen twice a second, so moving a brick moves its note; Play goes on while
  it reads. **Capture** keeps the frame on screen as the picture and lets go of the camera.
  Choosing a file, closing the tool and turning the camera plugin off let go of it too.
- **Zoom** (−, a slider and +, from 10% to 300%) makes the picture bigger or smaller around its
  middle, under a grid that stays put. The scan reads the picture as the board shows it, so the
  cells always match what you see; zoomed out, a cell with no picture in it is never a brick. A
  new picture from a file starts at 100%.
- **Save as .png file** saves a picture of the grid: the row names, the picture as zoomed, and the
  on cells in the accent colour, drawn in the theme's colours, as `bricks.png`.
- **The grid** lies over the picture. With `music.pitch` or `drums.play-drum` blocks in the tool
  block's mouth, it has one row for each pitch there, the highest at the top, then one for each drum,
  each once; a slot with a block plugged in gives no row. Without them, or opened from the tools list, its 8 rows are the notes
  of the project's key and mode, from the tonic in octave 4 up to the tonic an octave higher. Each column is
  one 1/8 note. **Columns** chips set 8, 16 (to start) or 32. With a picture the grid is scanned
  again; without one, the cells that still fit are kept. A picture reads left to right in every
  language, so the grid is never mirrored.
- **How a cell is read:** the picture is made small (320 pixels on its longest side), and each
  cell's pixels are averaged into one colour. That colour gets a family from its hue, saturation
  and lightness: very light is white, very dark is black, barely saturated is grey, and the rest
  go by hue (red, orange, yellow, green, cyan, blue, purple, magenta, pink). The family most cells
  have is the background, like a green base plate or white paper. Every cell of another family
  is on.
- **Notes:** neighbouring cells that are on in one row join into one longer note.
- **Fixing by hand:** clicking a cell switches it on or off, since photos have shadows and glare.
  The arrow keys move between cells, Home and End to the ends of a row, and Space or Enter switches the focused cell. Each cell's
  name says its pitch, column and on or off, like "sol 4, column 3, on", and each switch is said
  out loud ("Note on", "Note off").
- **Play** sweeps a line across the grid at the project's tempo (`music.tempo`), and each note
  sounds when the line reaches it, for all its columns, through the `sound` service. **Stop**
  stops it.
- **Save as action** writes a `bricks` action (`bricks1`… when taken) in one edit step, so one
  undo takes it back. It holds a `music.note` wherever any note starts or ends, with a
  `music.pitch` inside for each note that sounds all through it, or a `music.rest` when none
  does. So notes that start together play together, and a long note under a shorter one is cut
  where the shorter one ends. The note blocks sit inside a `music.tie`, so the long note is held
  across the cut, not struck again. Two notes of one row never touch (touching cells join), so the
  tie never joins two separate bricks. A drum brick is one `drums.play-drum`, hit where the brick starts,
  however long it is. A tie would move a hit in the middle of a held note to the note's start, so each hit
  begins a new `music.tie`, and a pitch still sounding then is struck again.
  Each pitch is written in letters spelled for the project's key setting, through `music.key`:
  B♭ in F major. The rows are read in fixed-do solfège, as the preview hears them, and a letter
  sounds the same with movable do on or off, so the action plays what Play played. On screen a
  row is named as it is written, spelled for the key, in the person's pitch names (`music.key`):
  ti♭ 4, or B♭ 4 with letters, in F major. A changed key renames the rows straight away
  (`listenToKeyChanges`); the rows keep the notes of the key the tool opened in.

## Needs

- `tools`: the Tool blocks palette and the `tools` service, to read the tool block's mouth and write blocks.
- `music`: the key's notes and their spelling (`music.key`), the tempo (`music.tempo`), the hertz of each pitch
  (`music.pitches`), and the blocks it writes.
- `sound`: plays the notes.
- `logic`: the action it writes.
- `camera` (optional): `camera.stream` for **Live camera** and **Capture**.
- `drums` (optional): the drum rows, their names (`drums.names`) and the kick drum the palette's scanner
  starts with. Without it the grid has no drum rows, and the palette gives the block empty.

## Services it gives

None.

## Messages it sends

None.
