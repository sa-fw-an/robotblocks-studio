# ensemble plugin

Turtles that know about each other, as in v3's Ensemble palette (`js/blocks/EnsembleBlocks.js`).
Each start block is one turtle of the ensemble, named by its start block's name.

## Blocks

| Palette | Blocks |
|---|---|
| Ensemble | `name`, `set-name`, `thread-count`, `nth-thread`, `thread-exists`, `as-thread` (holder), `new-thread`, `start-thread`, `stop-thread`, `sync`, `thread-x`, `thread-y`, `thread-heading`, `thread-color`, `set-thread-xy`, `set-thread-color`, `thread-heap`, `thread-pitch`, `thread-notes-played`, `thread-note-value` |

- The turtles are the start stacks, in stack order. A second start block with the same name is
  called "name 2", a third "name 3"; the blocks themselves don't change.
- A name no turtle has stops the thread with a kind error, where v3 says "Cannot find turtle".
- `as-thread` (v3's set turtle): the named turtle runs the blocks inside, then this thread drives
  its own turtle again.
- `new-thread` adds an empty start stack with that name, with one edit step, and starts it. If
  the name is taken, it broadcasts the name instead, as v3 does.
- `sync` (v3's turtle sync) waits until this thread's time reaches the named turtle's. Time
  never runs backwards, so a thread that is ahead carries on.
- `set-thread-color` changes the colour of this turtle's shell, not its pen, as in v3.
- A finished thread's turtle and heap keep their last values, so reading them still works.
- `thread-pitch`, `thread-notes-played` and `thread-note-value` (v3's turtle pitch number, notes
  played and note value) read a running turtle's music through the `music` service. Music
  memory ends with its thread, so a turtle that isn't running now stops them with a kind error.

## Needs

- `logic`: the turtles are `logic.start` stacks, and `new-thread` broadcasts with logic's trigger.
- Optional `turtle`: the turtle blocks read and move turtles through the `turtle` service. With
  the turtle plugin off they stop with a kind error.
- Optional `data`: `thread-heap` reads another turtle's heap through the `data` service.
- Optional `music`: the turtle music blocks read another thread's music through the `music`
  service (`readPlayed`). With music off they stop with a kind error.
- Optional `stage`: the turtle service draws through the calling block's ctx, so ensemble must be
  allowed to reach the stage when it moves another turtle.

## Services it gives

- `ensemble`: `memberName(stack)` gives the name a start stack's turtle goes by in the live run,
  by the same rule as the blocks (`nameMembers` in `members.ts`), for plugins that hear about a
  turtle outside a block, like sensors' "when turtle clicked". It follows `set-name` through its
  message, and Play gives the start blocks' names back. Types in `services.ts`.

## Messages it sends

- `ensemble.renamed` `{ stack, name }`: `set-name` gave this stack's turtle a new name.

## Memory

- Shared memory: the names `set-name` gave, by stack. Play makes it fresh, so every turtle gets
  its start block's name back.
