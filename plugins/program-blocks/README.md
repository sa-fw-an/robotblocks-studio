# program-blocks plugin

Blocks that build blocks while the program runs, as in v3's Program palette
(`js/blocks/ProgramBlocks.js`). Its palette is called "Program", as in v3.

## Blocks

| Palette | Blocks |
|---|---|
| Program | `make-block` (value), `connect-block`, `run-block`, `move-block`, `delete-block` |

- `make-block` makes a new block as its own stack and gives back its id. It knows v3's names:
  `note` (inputs: pitch, octave, note value, like `sol`, `4`, `4`), `tempo` (beats a minute and
  note value), `silence` and `start`. Any other block is made by its full name, like
  `turtle.forward`. Like v3, the thread then waits 1 second.
- `connect-block` hangs a loose stack below a block, or in its `do` mouth.
- `run-block` runs a block, with the blocks below it, inside this thread. A start block starts its
  stack as a new thread instead.
- `move-block` moves a loose stack in the workspace.
- `delete-block` deletes a block and everything below it and inside it.

Blocks are found by id, never by place (04 §11.5). Every change is one edit step, and the engine
groups one run's steps into one undo step, "Changes made while running". A running block can't
be deleted or unhooked, and a run makes at most 5,000 edits. A headless render, like an export,
edits a throwaway copy of the project.

Not built yet: `open-palette` and `save-as` need calls the base doesn't give yet.

## Needs

- `logic`: `run-block` treats `logic.start` as a start block.

## Services it gives

None.

## Messages it sends

None.
