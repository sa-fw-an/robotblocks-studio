# song-timeline plugin

The Song timeline tool: the song from left to right, with a row for each Start block, the bars on top, and a box as wide as it lasts for each part, like a verse. Boxes can be moved, repeated, copied, removed, renamed and added. The blocks are the song: the tool keeps nothing of its own, and each change is one edit step.

## What a row shows

- A row is a Start's blocks in order (`read-rows.ts`). A `do` block is a part, called by its action's name. The same action has the same colour in every row (`part-colors.ts`).
- A `repeat` with a typed number and only `do` blocks in it is one box with its number of times.
- Every other block that lasts is a plain box, "Other blocks". Neighbours share one box. A `do` whose name is worked out as the program plays is one of these too.
- Blocks that take no time, like `set tempo`, are settings. They have no box and keep their place.
- When one block holds the whole song, like `set instrument`, the row shows what is in it. It does so only when that block plays its blocks once, in order (`song-times.ts`).
- Stacks that something else starts, like `when I receive`, have no row, as they have no place in time.

## How long a box is

- A silent run times the blocks (`song-times.ts`), again once edits have rested for 0.4 seconds. While the program plays, the next reading waits for its end (`times-reader.ts`).
- The run ends after 10 minutes or 500,000 blocks, so `forever` and huge drawings don't hold up the page. A box that still plays there, or was never reached, has a dashed edge and a guessed width.
- A block that runs in several places is timed by its first run.
- The bars come from the first Start that plays notes. A project without notes shows seconds.

## What an edit does to the blocks

- Only the box that is dragged moves (`row-edits.ts`). Settings stay where they are, and a box lands right in front of the next one, after the settings there. So it plays with the settings of its new place, and the status line says so.
- Nothing goes after a block that nothing can hang below, like `forever` or `stop`.
- Repeat puts a `repeat` around the `do`, or changes its number. At 1 the `repeat` goes away.
- Copy puts a copy right after the box. A copied part plays the same action. Remove leaves the action in the project.
- "Make this a part" moves the box's blocks into a new action and puts a `do` in their place. The song sounds the same after it. It refuses where that can't be promised (`part-safety.ts`): with `return`, `input`, `pickup`, a `stop` outside a loop, blocks that change other blocks, a block of a plugin that is off, or while the program plays.
- An edit always starts from the project as it is at that moment. When the box or its new neighbour is gone, as in a Live room, nothing changes and the status line says so.

## Keys

The arrow keys choose a box, Shift with Left or Right moves it, and Delete removes it. Escape ends a drag. On a touch screen a finger scrolls the timeline, and drags the box that is chosen already.

## Needs

- `tools`: the group of the tools list it sits in.
- `logic`: the Start, action, `do` and `repeat` blocks, and `logic.actions` for new names.
- `music`: `music.bars` for the bars, and the first note of a new part.
- `score` (optional): the pickup before the first bar.

## Services it gives

None.

## Messages it sends

None.
