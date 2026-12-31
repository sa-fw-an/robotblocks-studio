# meter-tool plugin

The Meter tool: choose how many beats a bar has, the beat value, and which beats are strong; hear
them; keep them as blocks.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `meter` (Start, trigger `tool`): a click opens the Meter tool |

The first `music.set-meter` block inside `meter` gives the meter the tool starts with. Without
one it starts from the program's own meter blocks (the ones Update blocks changes), else from the project's Meter setting. The `music.on-strong-beat` blocks inside give its strong beats; without any,
the meter's own (below). `set-meter` holds only beats and a beat value, so a grouped meter like
5/8 as 2+3 is 5 beats of 1/8 with strong beats 1 and 3, and comes back the same way.

## The tool

- **Beats in a bar** (1 to 16) and the **Beat value**, a fraction typed as its top and bottom
  numbers (each a whole number from 1), so a beat can be any note value `set-meter` allows: 1/4
  for 3/4, 1/8 for 6/8 counted in six, or 3/8 (a dotted quarter note) for 6/8 counted in two. The
  beat value of the `set-meter` block is shown and written back exactly, so 2 beats of 3/8 stay 2
  beats of 3/8. A new meter gets strong beats on the first of each three in a compound meter: 6, 9, 12
  or 15 beats of any value (1 and 4 in 6/8 or 6/4, 1, 4 and 7 in 9/8, 1, 4, 7 and 10 in 12/8), 1 and
  3 in any meter of 4 beats (4/4, or 12/8 counted in four 3/8 beats), else beat 1 (3/8, 5/8, 7/8,
  2/2, 3/2 and a meter of 1 beat). Music's `on-weak-beat` counts strong beats the same way.
- Chips pick the common beat values (1/2, 1/4, 1/8, 3/8) in one press. The time signature the
  meter makes is drawn big, one number over the other: 2 beats of 3/8 read as 6 over 8.
- Each beat is a tile that says strong or weak: pressed means strong. The beat sounding now has an outline.
- The status line names the time signature and its strong beats, or says the blocks are made.
- **Reset**, in the ⋯ menu, puts back the meter the tool block holds.
- **Play**, first in the bar, goes round the bar at the project's tempo (from music's `music.tempo` service): a high note on
  strong beats, a low one on weak beats, each beat lasting its beat value. The beats are booked
  ahead on the sound clock, so a busy page never makes them late.
- **Make blocks** writes `music.set-meter` (a whole beat value as a number, any other as text
  like `3/8`, as a note value slot saves it) in one edit step, and shows it: one undo takes it back.
  Under it goes one `music.on-strong-beat` for each strong beat, when there is an action for it to
  run: the one an `on-strong-beat` inside the tool block names, if the project has that action. With
  none, only `set-meter` is written, since a block naming a missing action stops the program.
- When the tool already made its blocks, or the program has exactly one `set-meter`, the button is
  **Update blocks**: it writes over that `set-meter` and the `on-strong-beat` blocks right under it,
  in place, so there is never a second `set-meter`. Each strong beat keeps the
  action it ran. A change to these blocks shows in the tool, also one made while it was closed. With several `set-meter` blocks it can't know which one, so it adds new ones.
- The meter is kept in the project for the tool block, and comes back while the blocks inside it are
  the same (`saved-meter.ts`).

## Needs

- `tools`: the Tool blocks palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, and the project's tempo and meter.
- `sound`: plays the beats.

## Services it gives

None.

## Messages it sends

None.
