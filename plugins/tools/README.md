# tools plugin

The Tools palette and its colour. Each tool plugin, like `music-keyboard`, puts its tool block in
this palette by its full name, `tools.tools` (11 §6.1).

## Palettes

| Palette | Colour | Blocks |
|---|---|---|
| `tools` | `tools`, v3's green widgets colour | none of its own; tool plugins add theirs |

## Needs

Nothing.

## Services it gives

- `tools` (`ToolsService` in `services.ts`), for every tool plugin:
  - `listSetup(project, toolBlock)`: the blocks in a tool block's mouth, top to bottom, with the
    blocks inside them, so a tool can read its setup (04 §11.4).
  - `addStackStep(project, blocks, label)`: one edit step that adds the blocks as one new stack,
    right of the other stacks, with fresh ids like `tool1`. One tool action is one undo (05 §4.3).

## Messages it sends

None.
