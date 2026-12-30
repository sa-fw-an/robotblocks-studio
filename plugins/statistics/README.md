# statistics plugin

The Statistics tool: a bar chart of which plugins' blocks the project uses, and numbers about what
the project plays and draws.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `statistics` (Start, trigger `tool`): a click opens the Statistics tool |

## The tool

It counts when it opens, and again on **Refresh**, its main action. The status line says how many
blocks it counted. When a count is done, screen readers hear
"Statistics updated."

**What your project uses.** It reads the project with `api.program.read()` and counts every
block by its plugin: a block's full name starts with its plugin's name, so `music.note` counts for
Music. A plugin can't see palettes, so the bars are by plugin, not by palette. Each bar is named by
the plugin's title, most blocks first, ties A to Z. The chart is plain SVG; screen readers read the
same numbers from a table that is not shown. Right to left, the bars grow from the right.

The titles come from the plugins themselves, through `api.text.pluginTitle`. A plugin with no
title, like one that isn't installed, shows its own name.

Under the chart, **Ornament blocks** says how many blocks from music's Ornament palette the project
uses, when there are some.

**Skills used.** A radar chart scores the project on eleven areas: rhythm, pitch, tone, graphics,
pen, number, flow, action, sensors, media and ensemble. Each palette names the area its blocks count
for (`area` in its plugin's `main.ts`); a palette with `none`, no area or an unknown one counts for
nothing. An area's score is how many different kinds of block from it the project
uses. The edge stands for at least 4 kinds. Screen readers read the scores from a table.

**What it played.** It runs a headless render of the project (`api.engine.renderHeadless`), cut at
600 seconds as the exporters are, and adds up its messages. Notes with `isSilent`, from a muted or
soloed-out stack, are left out:

| Number | From |
|---|---|
| Notes played | `music.notePlayed` messages with at least one pitch. A chord is one note. |
| Lowest and highest note | The pitch with the fewest and most hertz (`hz`), named as music wrote it (`pitches`), like `sol 4` |
| Note names used | Each pitch's words before its octave, like `sol` or `B♭`, once each, in the order first played. A pitch in hertz has no name. |
| Rests | `music.notePlayed` messages with no pitch and no drum: a note holding a `rest`, an empty note, or one `skip-notes` keeps quiet. `wait-beats` sends no message, so it is not counted. Shown only when there are some. |
| Notes in duplets | Two notes in a row, each half as long as a time the meter splits in three (`duplets.ts`): two 3/16 notes in 6/8, or two 3/8 notes in 3/4. The meter is the project's, then each `music.meterChanged`. In 4/4 the same notes are only dotted. Shown only when there are some. |
| Notes in triplets, in quintuplets | Notes whose `noteValue` has 3 or 5 as the odd part of its bottom, as the score plugin reads tuplets. Shown only when there are some. |
| Drum hits | Every drum in every `music.notePlayed` |
| Turtles moved, turtles drew | `turtle.moved`: the straight distance from `from` to `to`, for an `arc` the length round its circle, or for a `bezier` the `length` of its curve. "Drew" counts only moves with `isPenDown`. |
| Run length | The render's `endTime`, in seconds |

With none, it says "No notes played", "No drum hits" or "No turtle moves". If the run stopped at an
error, the time limit or the block limit, a sentence says only part was counted.

## Needs

- `tools`: the Tool blocks palette.
- Optional: `music`, whose `music.settings` gives the meter the project starts in.

## Services it gives

None.

## Messages it sends

None.
