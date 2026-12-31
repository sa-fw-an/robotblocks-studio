# tempo-tool plugin

The Tempo tool: metronomes to hear, change and tap a tempo, then keep it as `set-tempo` blocks.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `tempo` (Start, trigger `tool`): a click opens the Tempo tool |

Each `music.set-tempo` or `music.master-tempo` block inside `tempo` gives one metronome, at the
tempo typed in its `bpm` slot, counting beats of its `beat-value`. Without one the
tool starts from the program's own tempo block when there is just one, else with a single metronome
at the project's tempo, from music's `music.tempo` service.

## The tool

- **Play**, first in the bar, starts every metronome; each clicks on its beats and its ball crosses once a
  beat. The click is a short electronic synth note, booked half a second ahead on the sound clock, so a
  busy page never makes it late. A new tempo books the clicks still to come again, and Stop cancels them (`click-player.ts`).
- Each metronome is a card: its tempo drawn big between **Slower** and **Faster**, the tempo's
  Italian name (Largo up to Presto), a slider from 30 to 240, the ball, and **Tap**. Cards sit
  side by side when the window is wide. The status line says what to do next, or that the blocks are made.
- **Slower** and **Faster** change a tempo by a tenth, at least 1. The box takes a typed tempo
  when it is left or Enter is pressed. Tempos stay from 30 to 1000, like music's tempo blocks.
- **Tap**: tap twice or more; the tempo is a minute over the average gap between the last 5
  taps. A gap of more than 2 s starts again.
- **Make blocks** writes one `music.set-tempo` per metronome, with the beat value its block had
  (1/4 for one no block gave), in one edit step: one undo takes it back. When the program already has the
  blocks the tool made, or just one tempo block, the button is **Update blocks** and types the tempo
  in them instead (`tempo-blocks.ts`). A tempo typed in one of those blocks since shows in the tool.
- **Live link to the program** keeps the tool and those blocks at the same tempo: each change is
  typed in the blocks at once, and a tempo typed in a block shows in the tool. The music plugin hears
  a changed tempo block from the next note on, so a playing program follows along. A drag of the slider
  is one undo step.
- Keys, for the metronome that has focus, else the first: **T** taps, **Up** and **Down** change the
  tempo by 1, and with **Shift** by a tenth. They do nothing while a tempo is typed.
- The tempos are kept in the project for the tool block, and come back for each tempo block inside
  it that is still the same (`saved-metronomes.ts`).

## Needs

- `tools`: the Tool blocks palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, and the project's tempo.
- `sound`: plays the clicks.

## Services it gives

None.

## Messages it sends

None.
