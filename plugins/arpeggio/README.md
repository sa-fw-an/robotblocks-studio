# arpeggio plugin

The Arpeggio tool: a grid of semitones by steps; each note inside the tool block is played once
per step, moved up by the semitones marked in that step. Its block is `arpeggio`.

## Blocks

| Palette               | Blocks                                                                              |
| --------------------- | ----------------------------------------------------------------------------------- |
| Tools (`tools.tools`) | `arpeggio` (Start, trigger `tool`, slot `columns`): a click opens the Arpeggio tool |

`columns` is how many steps the grid has: a whole number from 2 to 20, else 4. The
palette shows the block holding a 1/16 note of do 4. Each `music.note` inside, with
the first `music.pitch` in it, is a note the grid plays. Without one it plays do 4 at 1/16.

## The tool

- 13 rows, 12 semitones up (the octave) at the top to 0 at the bottom, by one column per step.
  The rows of the major scale are tinted, so a chord's notes are easy to find (the tool can't
  know the key without a run, so it uses major, the default key).
- **Clicking a cell** marks it and plays the first note moved up that far; each step holds one
  mark, so marking a cell clears the rest of its step. Clicking a marked cell clears it.
- The grid is one Tab stop; the **arrow keys** move between cells (mirrored in right to left),
  **Home** and **End** go to the first and last step of the row, and Enter or Space marks. **Shift with the up or down arrow**, or **Move up** and **Move
  down**, move every mark a row, the top and bottom wrapping round. **Clear**, in the ⋯ menu,
  clears every mark.
- The window follows the tool recipe: **Play** is the main action, first; the grid fills the
  window, its cells growing with it; the status line says how many steps are marked, which
  step is playing, or, after **Save as action**, what it made and that Undo takes it back. In the tools list it is under Make music, in the pitch blocks' colour.
- The tool window keeps the marks in this browser for its tool block (`toolWindow.saveWork`, one
  grid for each tool block in each project, the newest 20; `saved-marks.ts`). Closing the tool and opening
  it again from the same block brings them back, as long as the block has as many steps. They are
  never kept in the project.
- **Play** plays each note in turn, once per step: at the step's mark, or a rest. Each sound lasts
  its note value at the project's tempo (`music.tempo`), through the `sound` service.
- **Save as action** writes an action named `arpeggio` (`arpeggio1`… when taken) that plays what
  Play plays, in one edit step: for each note and step, the note (its value and pitch), a rest
  of its value, or the note inside a `music.transpose` by the step's semitones. It writes notes,
  not a `music.arpeggio`, so the action needs no `music.define-chord` to run before it.
  The note's pitch is written in letters spelled for the project's key setting, through music's
  `music.key` service: B♭ in F major, not la♯. A letter sounds the same with movable do on or
  off, so the action plays the pitches Play played. The action can play anywhere, so the key
  setting is the only key the tool can know.

## Needs

- `tools`: the Tool blocks palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, the project's tempo, and `music.key` to spell pitches.
- `sound`: plays the notes; Play books them in time with `playPreview`.
- `logic`: the action it writes.

## Services it gives

None.

## Messages it sends

None.
