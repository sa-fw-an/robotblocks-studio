# program-blocks plugin

Blocks that build blocks while the program runs. Its palette is called "Program".

## Blocks

| Palette | Blocks |
|---|---|
| Program | `make-block` (value), `connect-block`, `run-block`, `move-block`, `delete-block` |

- `make-block` makes a new block as its own stack and gives back its id. It knows short names:
  `note` (inputs: pitch, octave, note value, like `sol`, `4`, `4`), `tempo` (beats a minute and
  note value), `silence` and `start`. Any other block is made by its full name, like
  `turtle.forward`. The thread then waits 1 second, so you see the block appear.
- `connect-block` hangs a loose stack below a block, or in its `do` mouth.
- `run-block` runs a block, with the blocks below it, inside this thread. A start block starts its
  stack as a new thread instead. It finds the block by its id, then by an action's name, then as
  the first block called that, reading down each stack in turn: `forward`, `pen up` and
  `turtle.pen-up` all work. The name is the block's own, the same in every language.
- `move-block` moves a block, with the blocks below it, to a place in the workspace. A block that
  isn't the top of a stack comes out of its place first and starts its own stack there.
- `delete-block` deletes a block and everything below it, inside it and plugged into it.

Moving or deleting a value block leaves the slot it was in empty.

Blocks are found by id or name, never by place. Every change is one edit step, and the engine
groups one run's steps into one undo step, "Changes made while running". A running block can't
be deleted or unhooked, and a run makes at most 5,000 edits. A headless render, like an export,
edits a throwaway copy of the project.

## Needs

- `logic`: `run-block` treats `logic.start` as a start block, and finds a `logic.action` by its name.

## Services it gives

None.

## Messages it sends

None.
