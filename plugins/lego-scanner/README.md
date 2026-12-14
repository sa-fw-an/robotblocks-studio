# lego-scanner plugin

The Lego Scanner: a photo of coloured bricks (or any coloured things on a plain background) read as
notes on a grid, to fix by hand, hear and keep as an action.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `lego-scanner` (Start, trigger `tool`): a click opens the Lego Scanner |

The `music.pitch` blocks in the block's mouth are the grid's rows (see below). Settings › Tools… opens it too.

## The tool

- **Choose a picture** opens the browser's file picker for an image file. **Take a photo** takes
  one still photo from the camera; it shows only while the `camera` plugin is on.
- **The grid** lies over the picture. With `music.pitch` blocks in the tool block's mouth, it has
  one row for each pitch there, each pitch once, the highest at the top; a pitch slot with a block
  plugged in gives no row. Without them, or opened from Settings › Tools…, its 8 rows are the notes
  of the project's key and mode, from the tonic in octave 4 up to the tonic an octave higher. Each column is
  one 1/8 note. **Columns** sets 8, 16 (to start) or 32. With a picture the grid is scanned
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
  The arrow keys move between cells, and Space or Enter switches the focused cell. Each cell's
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
  tie never joins two separate bricks.
  Each pitch is written in letters spelled for the project's key setting, through `music.key`:
  B♭ in F major. The rows are read in fixed-do solfège, as the preview hears them, and a letter
  sounds the same with movable do on or off, so the action plays what Play played. On screen a
  row is named as it is written, spelled for the key, in the person's pitch names (`music.key`):
  ti♭ 4, or B♭ 4 with letters, in F major. A changed key renames the rows straight away
  (`listenToKeyChanges`); the rows keep the notes of the key the tool opened in.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the tool block's mouth and write blocks.
- `music`: the key's notes and their spelling (`music.key`), the tempo (`music.tempo`), the hertz of each pitch
  (`music.pitches`), and the blocks it writes.
- `sound`: plays the notes.
- `logic`: the action it writes.
- `camera` (optional): `camera.photo` for **Take a photo**.

## Services it gives

None.

## Messages it sends

None.
