# Engine (`@rbs/engine`)

Runs a program. Each stack runs as a thread with its own run time. The engine decides which thread goes next, and handles pause, step and stop.

It may import only the layers below it: the Plugin API, the Kernel and the Program.

## What it does

- Starts the stacks that Play or a trigger starts, as threads.
- Runs each block with its `ctx`, and pauses a thread when it waits.
- Picks the thread with the earliest run time next, so every run gives the same order.
- Guards against a loop that never waits: after 10,000 blocks with no wait, a thread waits 1/60 s of run time. That wait moves the thread's run time, so a thread that does that much work between two waits lands 1/60 s later than its blocks say.
- Turns a block's error into a red block, and stops only that thread.
- Works out each slot to what its type promises. A number or fraction slot fails with `needsNumber` for words, Infinity and NaN.
- Stops a stack run inside another (`ctx.runStack`) more than 100 deep with a `tooDeep` error. `ctx.stackDepth` says how deep a block runs, and `ctx.isLastBlockOf` lets a plugin see that a block ends such a stack, so a call there can take that stack's place instead of going deeper.
- Runs blocks in a rehearsal (`ctx.rehearse`), so a Value can measure the blocks in its mouth: at once, on a copy of the thread's memory and the shared memory, with no messages, highlights or edit steps. The engine says it is rendering meanwhile, so plugins record what they would book, and the engine throws that away. Blocks that never finish fail with `neverEnds`.
- Plays from a block, or loops it (`playFrom`). A quiet headless run first finds when the block first runs, a slice on each tick, so a big project never freezes the page.
- Runs everything before that moment at once and unheard, with the same seed, so memory, random numbers and drawings are as they would be. `api.time.isSkipped()` tells a plugin that a run time is not heard: it books no sound there, saves no file and asks nothing. A sound that began before the heard part stays silent, even if it would still sound.
- Begins each loop pass exactly where the last one ends. It sends `run.passEnded`, then `run.started` with `isNextPass: true`. After an edit it finds the block's times again while the pass plays, and stops at the end of the pass if the block is gone. A tapped stack ends with the pass.
- Runs a project headless (no screen, no waiting) for exports and tests.

## Main files

| File | What it does |
|---|---|
| `engine.ts` | `createEngine`: the engine the app uses |
| `scheduler.ts` | picks which thread runs next |
| `block-runner.ts` | runs the blocks of one thread |
| `block-ctx.ts` | makes the `ctx` a block's `run` gets |
| `rehearse.ts` | runs blocks on a copy of a thread, to measure them |
| `clock.ts` | the clock it is handed; tests use `createTestClock` |
| `live-run.ts` | a run in the app: pause, resume, step, slow |
| `play-from.ts` | `playFrom`: finds the block, then starts the run there |
| `part.ts` | the heard part, and what falls outside it |
| `part-search.ts` | finds a block's times in a headless run, a slice at a time |
| `catch-up.ts` | hurries through what comes before the heard part |
| `live-loop.ts` | begins each loop pass, and follows edits |
| `headless.ts` | `runHeadless`: a run with no screen and no waiting |
| `visual-queue.ts` | changes to the picture, applied when they are due. Stop shows every one already booked at once, and drops the booked highlights |
| `trace.ts` | `formatTrace`: a run written as text, for golden tests |

## Rules

The engine has no timer of its own. It never uses `Date.now()`, `setTimeout` or `setInterval` for program timing.
