# code plugin

The Code tool: shows the project's stacks as JavaScript, one line per block. A click on a line
shows its block in the editor. The code can be edited and made back into blocks.

## The tool

- Open it from the tools list. It adds no blocks.
- Each stack is one `async function stack1(mouse) { … }`, in stack order (`write-code.ts`).
- Most blocks are a call on `mouse`, like `await mouse.forward(100);`. A block with a mouth
  gets one `async () => { … }` per mouth after its slots, like
  `await mouse.playNote('1/4', async () => { … });`. A block plugged into a slot is a call
  without `await`, like `mouse.random(1, 10)` (`write-expression.ts`).
- Four blocks are plain JavaScript: `logic.repeat` is `for (let i = 0; i < 4; i++) { … }` (then
  `j`, `k` for loops inside it), `logic.if` is `if (…) { … }`, `logic.if-else` is
  `if (…) { … } else { … }`, and `logic.while` is `while (…) { … }`. An if-else whose else
  holds only an if or if-else is written `} else if (…) {`.
- A `logic.comment` block is a `//` line of its own, like `// draw the roof`
  (`comment-block.ts`). Its text can't hold a line break or start with `!` there, so such a
  comment is written as its call, like `await mouse.comment('! first');`.
- The logic blocks for sums, comparisons and yes-no are JavaScript signs between their two
  slots, like `a + b`, `a <= b` or `a && b`, and not is `!a` (`operators.ts`). The signs are
  `||`, `&&`, `===`, `!==`, `<`, `>`, `<=`, `>=`, `+`, `-`, `*`, `/` and `%`, in JavaScript's
  order: `a + b * c` is `a + (b * c)`. Brackets are written only where the blocks need them,
  like `(a + b) * c` or `a - (b - c)`, and a list beside a sign is always in brackets.
- Slot values are written as JavaScript values: `4`, `'1/4'`, `true`, `[1, 2]`, `{ name: 'sol', octave: 4 }`
  (`write-value.ts`). A slot with no saved value shows its default; an empty slot shows `null`.
- A block with no code shape, or with one plugged into it, is a `// !` line that names it, like
  `// ! media.image: …`. Its mouths are left out.
- A value block with a mouth takes several lines, which all show the block it is plugged into.
- A block folded in the editor has `// folded` at the end of the line that opens its first mouth.
- The code follows every change to the project, undo and redo included.
- The code is one list with one tab stop (`tools/code-lines.tsx`). The arrow keys, Home and End
  move between lines; Enter, Space or a click on a line shows its block in the editor.
- **Play**, first in the bar, plays the project as the app's Play does; while a run goes it is
  **Stop**, and while paused the bar shows **Continue**, **Step** and **Stop**. **Edit code**
  follows. The ⋯ menu holds **Copy code**, **Show the console** and, only while viewing,
  **Load an example** (a scale written from blocks, `example-program.ts`).
- **The console** shows what print blocks print and each block that stops with a problem, with
  its code line; pressing such a line shows the block. A new run clears it. Its divider resizes it.
- **Code map** (a chip beside **Code**): a box per stack, with a line to each action it calls by
  name, from `do`, `calc` or any other block with a slot for an action, like `on-every-beat`; a missing name is dashed, one worked out while running is `?`. A press on a box shows its
  stack. An action that calls itself gets a `↻` and thicker lines. The search box keeps the stacks of
  that name and those one call away. Buttons or the wheel with Ctrl/Cmd zoom; a drag moves the view.
- Lines are coloured by a small reader of words and signs (`code-tokens.ts`).

## How to write it

**How to write it**, under the code, lists one example for every block the code knows, grouped
by the plugin that owns the block, like `await mouse.forward(100);` (`list-examples.ts`). It is
built from the code shapes with their defaults (`write-example.ts`), so a new shape shows up by
itself. The search box keeps only the examples that hold the typed words. The examples are
written only while the list is open, and again only when the search changes.

## Save as a file

The project menu's **Export… › JavaScript code** saves the code the tool shows as `<project title>.js`.
A project with no blocks saves nothing and says so.

## Edit code

- **Edit code** shows the code as text to change. **Make blocks** reads it and swaps every stack
  of the project for the blocks it describes, in one edit step, so one undo brings the old
  blocks back (`make-blocks.ts`, `code-step.ts`). A function named like `stack2` takes the place
  of the old second stack, even if the functions moved. Its top block keeps the old top's id when it
  is the same kind of block, so a Start's Mute and Solo and its kept tool work stay with it, and
  never pass to a different block; any other stack goes to the right.
  A block marked `// folded` stays folded. Code that is the same as the blocks write changes
  nothing. **Cancel** leaves the blocks as they were, and asks first when code was typed.
- While editing, **Play** comes first, then **Make blocks** and **Cancel**. Play reads the code
  as typed: a problem goes to the console and nothing plays; else the code becomes blocks in a
  project of their own, played with `api.tools.playProject`, so the real project never changes
  and the code never runs as JavaScript (`code-run.ts`, `tools/play-code.ts`).
- **Breakpoints**: press a line number, or use the ⋯ menu for the cursor's line. Only a line
  ending in `;` or `{` takes one, never next to another (`breakpoints.ts`). The run pauses at the
  block starting on that line, whose number fills with the accent colour. **Make blocks and play**
  is in the ⋯ menu. A line with a problem gets a mark in the gutter (`tools/editor-text.tsx`).
- Each time typing pauses, the status line shows the code's first problem, in Make blocks' words;
  screen readers hear each new one once (`tools/use-live-problem.ts`).
- If the blocks change while the code is edited, like a drag or an undo, Make blocks waits: the
  tool says so and offers **Load the new code** or **Replace the blocks anyway**
  (`tools/code-editor.tsx`). `stack2` still means the second stack when the code was written,
  so a stack deleted meanwhile passes nothing to another.
- The code is only read, never run. The reader knows only what the tool writes (`read-code.ts`,
  `read-value.ts`): one `async function name(mouse) { … }` per stack, the calls and plain JavaScript
  forms above, `else if`, values, the signs above with brackets, `//` comments, and `await` and `;`
  left out or not. A sign's block still reads back from its call, like `mouse.plus(1, 2)`.
- Comments: a `//` comment on a line of its own inside a function is a comment block. The only
  other comment line the tool writes there is a `// !` line, which is a problem (below). A comment
  after code on its line, like `// folded`, or one outside every function, is only a comment, as
  every comment is with the logic plugin off.
- Anything else, like `**`, `==`, or a call that isn't on `mouse`, is a problem: the tool
  says which line and what is wrong, and changes nothing. So is a value that doesn't fit its
  slot, by the same checks opening a project file makes (`slot-check.ts`), a block plugged into a
  Start block or a plain value block like `mouse.number(…)`, a `// !` line as the tool writes it (a comment of your
  own that starts with `// !` is a comment block), a call with the wrong parts or with blocks inside when it has no mouth (the tool shows how to write it),
  a loop that doesn't count up from 0 by one, a Start block that isn't alone in its function, a block after an End block, an object like
  `{ block: 'b1' }`, and code nested deeper than 200 levels (`code-reader.ts`).
- A slot comes back holding the value written in the code, so a slot that wasn't saved before
  is saved with its default after.

## Code shapes

A **code shape** says how one block is written: its method name, its form, its slots in order
with their slot types and defaults, its mouths, and whether it is a Start, End or plain value
block (`code-shape.ts`). Everything but the method comes from the block's definition, read with
`api.blocks`, so a new block in any plugin is written and read back with no work here
(`code-shapes.ts`). The shapes are made once for each `api.blocks`, which is new each time
plugins are switched on or off, so writing and reading the code never makes them again.

- A block's method is its short name in camelCase: `turtle.pen-up` is `penUp`. The table in
  `method-names.ts` names the few that differ: four names, like `music.note` as `playNote`,
  and blocks whose short name another block has too, like `stage.left` as `stageLeft`.
- **Method names are released names: they never change**, or saved code stops reading back.
- No two blocks share a method, so each call reads back as one block. Two that do stop the
  Code tool with an error that names both.
  `apps/studio/tests/code-shapes.test.ts` checks this over every block, and that the released
  names stay the same.
- Values are checked with `fitsSlotValue`, the check opening a project file makes, so a value
  that can't be saved can't be typed either (`slot-check.ts`).
- A block whose own default doesn't fit its slot has no code shape, since its code couldn't be
  read back.
- With the logic plugin off, `for`, `if` and `while` are words the code can't read.

## Needs

Nothing. It uses `api.program`, `api.blocks` and `api.tools`. Optional `tools` groups Code in the
tools list. Optional `logic` sends `logic.printed`, whose `block` gives the console its code line.

## Services it gives

- `code` (`code-service.ts`, types in `services.ts`), for a plugin that writes programs, like the
  AI tools:
  - `guide()`: a short list of every block the code knows, for an AI model, grouped by plugin, like
    `playNote(value='1/4', {do})` (`write-guide.ts`). A slot that is not a number shows its default;
    a dropdown lists its first 12 choices. Plain JavaScript forms and signs, like `for` and `+`, and
    blocks that only open a tool are left out. Start-shaped blocks have a line of their own.
  - `listPlugins()`: every plugin that is on and has blocks, with all about each block, in the app's
    language, from its definition and its plugin's `text/`, and how it is written (`block-facts.ts`).
  - `write()`: the open project as code, as the tool shows it.
  - `findProblem(code)`: the words for the code's first problem, as Make blocks says them, or
    nothing when it reads.
  - `put(code, way)`: reads the code and puts its stacks in the project in one edit step, so one
    undo takes it back: `replace` swaps every stack as Make blocks does, so `stack1` keeps the
    old first stack's place, Mute and Solo; `add` puts them to the right of the old ones (`code-step.ts`). A problem changes nothing
    and gives its words.

## Messages it sends

None.
