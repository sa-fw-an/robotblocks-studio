# Add a block

A block is one file in your plugin's `blocks/` folder. It exports one `defineBlock({...})`.

## 1. Pick the shape

| Shape | Use it for | Example |
|---|---|---|
| `command` | doing something | `turtle.forward` |
| `holder` | a command with mouths that runs other blocks | `logic.repeat`, `logic.if` |
| `start` | the top of a stack, started by Play or a trigger; nothing plugs into its slots | `logic.start` |
| `end` | nothing may go below it | `logic.stop` |
| `value` | giving back a value | `logic.plus` |
| `yes-no` | giving back yes or no | `logic.and` |

## 2. Write the file

Name the file after the block: `blocks/pause.ts` holds `pause`.

```ts
import { defineBlock } from '@rbs/plugin-api';

const LONGEST_PAUSE_SECONDS = 60;

export default defineBlock({
  name: 'pause',
  palette: 'wiggle',
  shape: 'command',
  slots: {
    seconds: { type: 'number', default: 1, rules: { min: 0 }, quickPicks: [0.5, 1, 2] },
  },
  *run(ctx, { seconds }) {
    if (seconds > LONGEST_PAUSE_SECONDS) return ctx.fail('tooLong');
    yield* ctx.wait(seconds);
  },
});
```

- `name` is the short name. Its full name is `wiggle.pause`.
- `palette` is one of your palettes, or another plugin's by full name, like `tools.tools`.
- `run` gets `ctx` and the slot values, already worked out.
- A `value` block also says what it gives back, like `gives: 'number'`.

## 3. Slots

```ts
slots: {
  steps: { type: 'number', default: 100, rules: { min: 0 }, quickPicks: [10, 50, 100] },
}
```

| Field | Means |
|---|---|
| `type` | `number`, `fraction`, `text`, `yes-no`, `dropdown`, `name`, `anything`, `file`, or a plugin's type like `music.pitch` |
| `default` | the value a new block starts with |
| `rules` | `min`, `max`, `more` (above this number), `whole`, `allowed`, `notEmpty` |
| `options` | for a `dropdown`, its list of choices; for a `name` or `text` that names something, the kind of name it holds, like `{ kind: 'logic.variable' }`; to name a start-shaped block, that block's full name, like `{ kind: 'logic.action' }` |
| `quickPicks` | ready-made choices in the picker; a `fraction` slot always has some, for its wheel |
| `lazy: true` | not worked out before `run`. Ask for it with `yield* ctx.value('test')`. Use it when the block reads the slot many times, like `while`. |

## 4. Run: does it wait?

If `run` never waits, write a plain function and return the result:

```ts
run: (_ctx, { value }) => Math.abs(value),
```

If `run` waits or runs a mouth, write it as a generator (`*run`) and call each waiting step with `yield*`:

```ts
*run(ctx, { test }) {
  if (!test) return;
  return yield* ctx.runMouth('do');
},
```

A holder lists its mouths with `mouths: ['do']`. Return what `runMouth` gives back, so `stop` and `return` inside it still work.

A value can have one mouth too, always `mouths: ['do']`, to measure the blocks inside it, like `music.note-count-inside`.
Run it in a rehearsal: `ctx.rehearse` runs the blocks at once on a copy of the thread, then throws the copy away. Nothing in it is heard, drawn, sent or kept. You get back what your function returns:

```ts
run: (ctx) =>
  ctx.rehearse(function* (trial) {
    const start = trial.now();
    yield* trial.runMouth('do');
    return trial.now() - start;
  }),
```

Inside it, use `trial`, not `ctx`: `ctx` still belongs to the real thread.

## 5. What `ctx` gives you

| Need | Use |
|---|---|
| wait | `yield* ctx.wait(seconds)` |
| the thread's run time | `ctx.now()` |
| a random number | `ctx.random()` |
| run a mouth | `yield* ctx.runMouth('do')` |
| measure a mouth without playing it | `ctx.rehearse(function* (trial) { … })` |
| your plugin's memory for this thread | `ctx.memory(memory)` |
| another plugin's service | `ctx.service<StageService>('stage')` |
| send a message | `ctx.send('wiggle.paused', data)` |
| stop with a kind error | `ctx.fail('tooLong')` |
| run another stack inside this thread | `yield* ctx.runStack(top)` |
| how many `runStack` runs this block sits inside (0 for the thread's own stack) | `ctx.stackDepth` |
| whether this block is the last to run in `top`, a stack run with `runStack` | `ctx.isLastBlockOf(top)` |

## 6. Errors

`ctx.fail('code')` stops the thread and turns the block red. Put the words under `errors` in `text/en.json`:

```json
"errors": { "tooLong": "Pause for 60 seconds or less." }
```

You can pass values for the message: `ctx.fail('tooLong', { most: 60 })` with `"Pause for {most} seconds or less."`.

If the block uses a plugin that may be off, say which: `ctx.fail('needsPlugin', { plugin: 'music' })`.
The base has the words for this code, and puts a **Turn on** button beside them.

Don't `throw`. Don't `catch` an error you can't fix.

## 7. Memory

If a block must remember something for the rest of the run, add `memory.ts`:

```ts
import type { PluginMemory } from '@rbs/plugin-api';

type WiggleThreadMemory = { count: number };

const memory: PluginMemory<WiggleThreadMemory> = { thread: { count: 0 } };

export default memory;
```

List it in `main.ts` (`memory,`) and read it in a block with `ctx.memory(memory).count`. Thread memory starts fresh for each thread. Use `shared` for values the whole run shares.

### Show a value in the Status tool

The Status tool shows a column for each value block a user puts in it. A column reads the status field with the block's own name, so give that field in `memory.ts`. For a block `wiggle.count`:

```ts
const memory: PluginMemory<WiggleThreadMemory> = {
  thread: { count: 0 },
  statusFields: (thread) => ({ count: thread.count }),
};
```

The column's title is the field's name, unless the Status tool has words for it under `fields` in `plugins/status/text/`.

## 8. Words

Every block needs a label, a name for each slot, and a help line in `text/en.json`, `es.json` and `ar.json`:

```json
"pause": {
  "label": "pause",
  "slots": { "seconds": "seconds" },
  "help": "Waits this many seconds.",
  "searchWords": "wait, rest, hold"
}
```

`searchWords` is optional, but each palette needs at least one block that has them. They are other words a learner may type to find the block, separated by a comma and a space. Translate the idea, not the word. Search shows a block whose label is exactly what was typed first, then blocks with exactly that search word. Accents can be left out when typing: `atras` finds `atrás`, after everything that matches as typed.

## 9. An example (for blocks beginners use)

`example` is a small stack shown in the block's help, which a user can drag out:

```ts
example: {
  name: 'logic.start',
  inside: { do: [{ name: 'wiggle.pause', slots: { seconds: 2 } }] },
},
```

## 10. List it and test it

Add the block to `blocks: [...]` in `main.ts`. Then test it: see [testing.md](testing.md).

Ask AI learns the block by itself: the app sends it your block's label, slots, `help` and `searchWords` with every question. So write a `help` that says what the block does, and what it doesn't when its name may mislead.

## Show it in the Code tool

The Code tool (`plugins/code/`) shows blocks as JavaScript, and makes edited code back into
blocks. It reads your block's slots, defaults and mouths from its definition, so there is nothing
to add. Your block is written as a call named after its short name in camelCase: `wiggle.pause-all`
is `await mouse.pauseAll(…)`.

If another block already has that method, `apps/studio/tests/code-shapes.test.ts` fails. Then give
yours a method of its own in the table in `plugins/code/method-names.ts`. Once released, a method
name never changes.

## Released names

Once a block ships, its full name, its slot names and its mouth names never change. Users have projects that use them.

To rename one: add the new name, and add an **upgrade step** that changes old projects. Raise `version` in `plugin.ts` by 1, and add the step to `upgrades` in `main.ts`:

```ts
upgrades: [{ to: 2, run(project) { /* change this plugin's old blocks in place */ } }],
```

See `plugins/music/upgrades.ts` for a real one.

## A block that other blocks pick by name

Some blocks make something with a name, like a timbre, and other blocks pick it by that name. When someone types a new name, those blocks should follow. Give `addToStep` in `main.ts`: it runs before each edit step and returns the changes that go with it, so one Undo takes back both. `changesForNewNames` works them out; see `followNewNames` in `plugins/timbre/incoming.ts`.

## Don't

- **Don't** use `setTimeout`, `setInterval` or `Date.now()` in a block. Use `ctx.wait` and `ctx.now()`.
- **Don't** use `Math.random()`. Use `ctx.random()`, so a run can be replayed.
- **Don't** write a colour in a block. Use your palette's colour name.
- **Don't** write words in code. Put them in `text/`.
- **Don't** import another plugin's code. Ask for its service through `ctx.service`.
