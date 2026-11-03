# meter-tool plugin

The Meter tool: choose how many beats a bar has, the beat value, and which beats are strong; hear
them; keep them as blocks.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `meter` (Start, trigger `tool`): a click opens the Meter tool |

The first `music.set-meter` block inside `meter` gives the meter the tool starts with. Without
one it starts at 4/4.

## The tool

- **Beats in a bar** (1 to 16) and the **Beat value**, a fraction typed as its top and bottom
  numbers (each a whole number from 1), so a beat can be any note value `set-meter` allows: 1/4
  for 3/4, 1/8 for 6/8 counted in six, or 3/8 (a dotted quarter note) for 6/8 counted in two. The
  beat value of the `set-meter` block is shown and written back exactly, so 2 beats of 3/8 stay 2
  beats of 3/8. A new meter gets strong beats 1 and 3 in 4/4, 1 and 4 in 6/8 (six 1/8 beats), else
  beat 1.
- Each beat is a button: pressed means strong. The beat sounding now has an outline.
- **Play** goes round the bar at the project's tempo (from music's `music.tempo` service): a high note on
  strong beats, a low one on weak beats, each beat lasting its beat value. A preview in page time.
- **Make blocks** writes `music.set-meter` (a whole beat value as a number, any other as text
  like `3/8`, as a note value slot saves it), then one `music.on-strong-beat` for each strong beat,
  running the action called `action`, in one edit step: one undo takes it back.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes.
- `sound`: plays the beats.

## Services it gives

None.

## Messages it sends

None.
