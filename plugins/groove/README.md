# groove plugin

The Groove tool: two sliders that make the whole song sound less like a machine, without changing any block.

## The tool

- **Swing** plays off-beat notes later: long, short, long, short. **Human touch** plays each note a tiny bit late, and a little louder or softer. Both go from 0 to 100, and at 0 the song plays exactly as written.
- A slider being dragged is heard from the next notes on. Letting go saves it, in one edit step, so one undo takes the drag back. Closing the window in the middle of a drag leaves the saved groove.
- **Back to 0** puts both sliders back in one edit step.
- **Play** plays the program, and is **Stop** while it runs.

Music keeps the two values as project settings and moves the sounds. [Its README](../music/README.md#groove) says how far each note moves.

## Needs

- `tools`: the group of the tools list it sits in.
- `music`: the `music.groove` service, which plays and saves the two values.

## Services it gives

None.

## Messages it sends

None.
