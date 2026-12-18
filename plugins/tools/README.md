# tools plugin

The Tool blocks palette and its colour. It adds no blocks of its own: each tool plugin, like `timbre`,
puts its tool block here by the palette's full name, `tools.tools`.

It also adds the tool groups the tools list sorts tools under, in this order: `tools.make` (Make
music), `tools.pitch` (Pitch and scales), `tools.time` (Time), `tools.sound` (Sound),
`tools.check` (See and check), `tools.bring` (Bring things in) and `tools.project` (Project). A
tool names one as its `group`.

## Needs

Nothing.

## Services it gives

- `tools` (`ToolsService` in `services.ts`), for tool plugins that want it:
  - `listSetup(project, toolBlock)`: the blocks in a tool block's mouth, top to bottom, with the
    blocks inside them, so a tool can read its setup.
  - `addStackStep(project, blocks, label, toolBlock)`: one edit step that adds the blocks as one
    new stack, with fresh ids like `tool1`. One tool action is one undo. With the tool block the
    tool was opened from, the stack goes beside it; without one, right of the other stacks. The
    blocks are `NewBlock`s from `@rbs/plugin-api`, written by its `newStacksStep`: a `NewBlock`
    may hold blocks in its mouths (`inside`) and Value blocks plugged into its slots (`plugged`),
    like a `logic.times` in a `music.hertz` block's `hz`.
  - `addStacksStep(project, stacks, label, toolBlock)`: the same for several stacks at once, side
    by side, left to right in the order given, so one undo takes them all back, like a MIDI
    file's parts.
  - `addActionStep(project, { word, blocks }, label, toolBlock)`: one edit step that adds a
    `logic.action` holding the blocks, as a new stack: a tool's "save as action". It is named the
    word, or the word with the first free number, like `stair1`, so no two actions share a name.

## Messages it sends

None.
