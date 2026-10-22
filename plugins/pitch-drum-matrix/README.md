# pitch-drum-matrix plugin

The Pitch-Drum Matrix tool: a grid of pitches by drums. Pick the drum each pitch plays, hear it,
and keep it as blocks. Rewritten from v3's `widgets/pitchdrummatrix.js`.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `pitch-drum-matrix` (Start, trigger `tool`): a click opens the matrix |

The `music.pitch` blocks inside `pitch-drum-matrix` are the rows, and its `drums.play-drum`
blocks the columns, in order, each drum once. Without them it starts with v3's sol 4, mi 4 and
re 4, and the kick drum, snare drum and ride bell.

## The tool

- Each cell is a button: pressed means that row's pitch plays that drum. A pitch plays one drum,
  so pressing another cell in the row moves the mark; pressing a marked cell clears it. Pressing
  plays the pitch, then the drum a quarter of a second later, as in v3.
- **Play** goes down the rows, a second each, playing each marked row; the row playing is tinted.
- **Clear** clears every mark.
- **Make blocks** writes, for each marked row, `drums.set-drum` with its drum, holding a 1/4
  `music.note` of its pitch, so the pitch plays as its drum. One edit step: one undo takes it back.
  v3 wrote `mapdrum` blocks instead, which we don't have.
- Drum names come from this plugin's words (copied from the drums plugin's); pitch names are shown
  as saved, like `sol 4`. Pitch previews are equal temperament from A4 = 440 Hz.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the pitch and note blocks.
- `drums`: the drum blocks, and the kit sounds as `drums.<id>` instruments.
- `sound`: plays the previews.

## Services it gives

None.

## Messages it sends

None.
