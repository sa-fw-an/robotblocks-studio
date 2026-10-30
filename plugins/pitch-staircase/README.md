# pitch-staircase plugin

The Pitch Staircase: a staircase of frequencies made by ratios, to hear as a scale or a chord and
keep as an action. Rewritten from v3's `widgets/pitchstaircase.js` and its `pitchstaircase` block
(`blocks/WidgetBlocks.js`).

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `pitch-staircase` (Start, trigger `tool`): a click opens the Pitch Staircase |

The palette shows it holding sol 3, as v3's does. Each `music.pitch` or `music.hertz` block inside
gives one stair. Without one there is a single stair at sol 3.

## The tool

- The stairs are listed highest first. A higher stair is drawn shorter, as a string that sounds
  higher is shorter. Each stair shows its frequency, its nearest pitch and its ratio to the
  block it came from.
- **Clicking a stair** adds a new stair at its frequency times the ratio in the two boxes (3/2 to
  start, as in v3), and plays it. A stair outside 27.5 Hz to 16744.04 Hz is refused, with a
  message; a stair already there is not added twice.
- **Play** beside a stair plays it. **Play chord** plays every stair together; **Play up and
  down** plays from the lowest stair to the highest and back. Each sound lasts one beat at the
  project's tempo (`music.tempo`), through the `sound` service.
- **Undo** takes back the last stair added; **Clear** takes back every stair added. The stairs
  from blocks stay.
- **Save as action** writes v3's `stair` action (`stair1`, `stair2`… when taken) holding a block
  per stair, highest first, in one edit step: a `music.pitch` when the stair is a pitch of the
  scale, else a `music.hertz` with two decimals. Inside an action these play as 1/4 notes.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, and the project's tempo.
- `sound`: plays the stairs.
- `logic`: the action it writes.

## Services it gives

None.

## Messages it sends

None.
