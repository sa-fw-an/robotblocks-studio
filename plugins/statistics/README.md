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

**Skills used.** A radar chart scores the project on eleven areas: rhythm, pitch, tone, mouse,
pen, number, flow, action, sensors, media and mice. Each block counts for its palette's area
(`rubric-scores.ts`), and an area's score is how many different kinds of block from it the project
uses. The edge stands for at least 4 kinds. Screen readers read the scores from a table.

**What it played.** It runs a headless render of the project (`api.engine.renderHeadless`), cut at
600 seconds as the exporters are, and adds up its messages:

| Number | From |
|---|---|
| Notes played | `music.notePlayed` messages with at least one pitch. A chord is one note. |
| Lowest and highest note | The pitch with the fewest and most hertz (`hz`), named as music wrote it (`pitches`), like `sol 4` |
| Note names used | Each pitch's words before its octave, like `sol` or `B♭`, once each, in the order first played. A pitch in hertz has no name. |
| Notes in triplets, in quintuplets | Notes whose `noteValue` has 3 or 5 as the odd part of its bottom, as the score plugin reads tuplets. Shown only when there are some. |
| Drum hits | Every drum in every `music.notePlayed` |
| Turtles moved, turtles drew | `turtle.moved`: the straight distance from `from` to `to`, for an `arc` the length round its circle, or for a `bezier` the `length` of its curve. "Drew" counts only moves with `isPenDown`. |
| Run length | The render's `endTime`, in seconds |

With none, it says "No notes played", "No drum hits" or "No turtle moves". If the run stopped at an
error, the time limit or the block limit, a sentence says only part was counted.

Rests are not counted: a rest sends no message, so the numbers can't know about it.

## Needs

- `tools`: the Tool blocks palette.

## Services it gives

None.

## Messages it sends

None.
