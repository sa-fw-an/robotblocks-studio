# pitch-drum-matrix plugin

The Pitch-Drum Matrix tool: a grid of pitches by drums. Pick the drum each pitch plays, hear it,
and keep it as blocks.

## Blocks

| Palette               | Blocks                                                                |
| --------------------- | --------------------------------------------------------------------- |
| Tools (`tools.tools`) | `pitch-drum-matrix` (Start, trigger `tool`): a click opens the matrix |

The `music.pitch` blocks inside `pitch-drum-matrix` are the rows, and its `drums.play-drum`
blocks the columns, in order, each drum once. Without them it starts with sol 4, mi 4 and
re 4, and the kick drum, snare drum and ride bell.

## The tool

- Each cell is a button: pressed means that row's pitch plays that drum. A pitch plays one drum,
  so pressing another cell in the row moves the mark; pressing a marked cell clears it. Pressing
  plays the pitch, then the drum a quarter of a second later.
- The grid is one Tab stop; the **arrow keys** move between cells (mirrored in right to left),
  **Home** and **End** go to the first and last drum of the row, and Enter or Space presses.
- **Play** goes down the rows, a second each, playing each marked row; the row playing is tinted.
- **Clear** clears every mark.
- The tool window keeps the marks in this browser for its tool block (`toolWindow.saveWork`, one
  matrix for each tool block in each project, the newest 20; `saved-marks.ts`). Closing the
  tool and opening it again from the same block brings them back, as long as the block's
  pitches and drums are the same. They are never kept in the project.
- **Make blocks** writes, for each marked row, `drums.map-pitch-to-drum` with its drum, holding
  a `music.pitch` of its pitch, so from then on every note of that pitch in the stack plays the
  drum instead. One edit step: one undo takes it back.
  Each pitch is written in letters spelled for the project's key setting, through music's
  `music.key` service: B♭ in F major, not la♯. A letter sounds the same with movable do on or
  off, so the blocks play the pitch the matrix previewed. The blocks can go anywhere, so the key
  setting is the only key the tool can know.
- Drum names come from this plugin's words (copied from the drums plugin's). Pitch names are shown
  as they are written, spelled for the project's key, in the person's pitch names (`music.key`):
  a row typed la♯ 4 shows ti♭ 4 in F major. A name music can't read shows as typed. A changed key
  shows straight away (`listenToKeyChanges`). Pitch previews read each name with `music.pitches`, in equal
  temperament from A4 = 440 Hz, as every tool previews.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the pitch and note blocks, `music.pitches` to read pitch names, and `music.key` to
  spell and name the pitches it writes.
- `drums`: the drum blocks, and the kit sounds as `drums.<id>` instruments.
- `sound`: plays the previews, booked in time with `playPreview`.

## Services it gives

None.

## Messages it sends

None.
