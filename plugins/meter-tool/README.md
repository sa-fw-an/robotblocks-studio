# meter-tool plugin

The Meter tool: choose how many beats a bar has, the beat value, and which beats are strong; hear
them; keep them as blocks. Rewritten from v3's `widgets/meterwidget.js`.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `meter` (Start, trigger `tool`): a click opens the Meter tool |

The first `music.set-meter` block inside `meter` gives the meter the tool starts with. Without
one it starts at 4/4.

## The tool

- **Beats in a bar** (1 to 16) and **Beat value 1/** (1 to 32), v3's limits. A new meter gets
  v3's strong beats: 1 and 3 in 4/4, 1 and 4 in 6/8, else beat 1 (v3 has none there).
- Each beat is a button: pressed means strong. The beat sounding now has an outline.
- **Play** goes round the bar at the project's tempo (from music's `music.tempo` service): a high note on
  strong beats, a low one on weak beats (v3 plays a snare and a kick). A preview in page time.
- **Make blocks** writes `music.set-meter`, then one `music.on-strong-beat` for each strong beat,
  running the action called `action`, in one edit step: one undo takes it back.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes.
- `sound`: plays the beats.

## Services it gives

None.

## Messages it sends

None.
