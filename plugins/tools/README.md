# tools plugin

The Tools palette and its colour. It adds no blocks of its own: each tool plugin, like `timbre`,
puts its tool block here by the palette's full name, `tools.tools` (11 §6.1).

## Needs

Nothing.

## Services it gives

- `tools` (`ToolsService` in `services.ts`), for tool plugins that want it:
  - `listSetup(project, toolBlock)`: the blocks in a tool block's mouth, top to bottom, with the
    blocks inside them, so a tool can read its setup (04 §11.4).
  - `addStackStep(project, blocks, label)`: one edit step that adds the blocks as one new stack,
    right of the other stacks, with fresh ids like `tool1`. One tool action is one undo (05 §4.3).
  - `addStacksStep(project, stacks, label)`: the same for several stacks at once, side by side,
    left to right in the order given, so one undo takes them all back, like a MIDI file's parts.
  - `addActionStep(project, word, blocks, label)`: one edit step that adds a `logic.action`
    holding the blocks, as a new stack: a tool's "save as action". It is named the word, or the
    word with the first free number, like `stair1`, so no two actions share a name.

## Messages it sends

None.
