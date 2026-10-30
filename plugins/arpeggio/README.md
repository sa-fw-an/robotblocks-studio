# arpeggio plugin

The Arpeggio tool: a grid of semitones by steps; each note inside the tool block is played once
per step, moved up by the semitones marked in that step. Rewritten from v3's `widgets/arpeggio.js`
and its `arpeggiomatrix` block (`blocks/WidgetBlocks.js`).

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `arpeggio` (Start, trigger `tool`, slot `columns`): a click opens the Arpeggio tool |

`columns` is how many steps the grid has: a whole number from 2 to 20, else 4, as in v3. The
palette shows the block holding a 1/16 note of do 4, as v3's does. Each `music.note` inside, with
the first `music.pitch` in it, is a note the grid plays. Without one it plays do 4 at 1/16.

## The tool

- 13 rows, 12 semitones up (the octave) at the top to 0 at the bottom, by one column per step.
  The rows of the major scale are tinted, as v3 tints the scale's rows (the tool can't know the
  key without a run, so it uses major, v3's default).
- **Clicking a cell** marks it and plays the first note moved up that far; each step holds one
  mark, so marking a cell clears the rest of its step. Clicking a marked cell clears it.
- The grid is one Tab stop; the **arrow keys** move between cells (mirrored in right to left)
  and Enter or Space marks. **Shift with the up or down arrow**, or **Move up** and **Move
  down**, move every mark a row, the top and bottom wrapping round, as in v3. **Clear** clears
  every mark.
- **Play** plays each note in turn, once per step: at the step's mark, or a rest. Each sound lasts
  its note value at the project's tempo (`music.tempo`), through the `sound` service.
- **Save as action** writes an action named `arpeggio` (`arpeggio1`… when taken) that plays what
  Play plays, in one edit step: for each note and step, the note (its value and pitch), a rest
  of its value, or the note inside a `music.transpose` by the step's semitones. v3 wrote an
  `arpeggio` block with a custom chord instead; our `music.arpeggio` has no custom chord.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, and the project's tempo.
- `sound`: plays the notes.
- `logic`: the action it writes.

## Services it gives

None.

## Messages it sends

None.
