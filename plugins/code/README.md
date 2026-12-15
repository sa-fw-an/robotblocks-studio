# code plugin

The Code tool: shows the project's stacks as JavaScript, one line per block. A click on a line
shows its block in the editor. The code can be edited and made back into blocks.

## The tool

- Open it from **Settings › Tools…**. It adds no blocks.
- Each stack is one `async function stack1(mouse) { … }`, in stack order (`write-code.ts`).
- Most blocks are a call on `mouse`, like `await mouse.forward(100);`. A block with a mouth
  gets one `async () => { … }` per mouth after its slots, like
  `await mouse.playNote('1/4', async () => { … });`. A block plugged into a slot is a call
  without `await`, like `mouse.random(1, 10)` (`write-expression.ts`).
- Four blocks are plain JavaScript: `logic.repeat` is `for (let i = 0; i < 4; i++) { … }` (then
  `j`, `k` for loops inside it), `logic.if` is `if (…) { … }`, `logic.if-else` is
  `if (…) { … } else { … }`, and `logic.while` is `while (…) { … }`.
- Slot values are written as JavaScript values: `4`, `'1/4'`, `true`, `null`, `[1, 2]`,
  `{ name: 'sol', octave: 4 }` (`write-value.ts`). A slot with no saved value shows its default.
- A block with no code shape, or with one plugged into it, is a `// !` line that names it, like
  `// ! turtle.bezier: …`. Its mouths are left out.
- A block folded in the editor has `// folded` at the end of its first line.
- The code follows every change to the project, undo and redo included.
- The code is one list with one tab stop (`tools/code-lines.tsx`). The arrow keys, Home and End
  move between lines; Enter, Space or a click on a line shows its block in the editor.
- The code is written again only when the project changes, and each line is split into tokens
  again only when the lines change.
- **Copy code** puts the whole code on the clipboard.
- Lines are coloured by a small reader that splits the code into words and signs
  (`code-tokens.ts`).

## How to write it

**How to write it**, under the code, lists one example for every block the code knows, grouped
by the plugin that owns the block, like `await mouse.forward(100);` (`list-examples.ts`). It is
built from the code shapes with their defaults (`write-example.ts`), so a new shape shows up by
itself. The search box keeps only the examples that hold the typed words.

## Save as a file

**Settings › Export… › JavaScript code** saves the code the tool shows as `<project title>.js`.
A project with no blocks saves nothing and says so.

## Edit code

- **Edit code** shows the code as text to change. **Make blocks** reads it and swaps every stack
  of the project for the blocks it describes, in one edit step, so one undo brings the old
  blocks back (`make-blocks.ts`, `code-step.ts`). A function named like `stack2` takes the place
  of the old second stack, even if the functions moved. Its top block keeps the old top's id when it
  is the same kind of block, so a Start's Mute and Solo and its kept tool work stay with it, and
  never pass to a different block; any other stack goes to the right.
  A block with `// folded` at the end of its first line stays folded. Code that is the same as
  the blocks write changes nothing. **Cancel** leaves the blocks as they were.
- **Make blocks and play** does Make blocks and, only if that worked, starts a run exactly as the
  Play button does (`api.tools.play`). When nothing starts on Play, the tool says so.
- While the code is typed, the tool reads it again each time typing pauses and shows its first
  problem with its line, in the same words Make blocks uses. Screen readers hear each new problem
  once, politely (`tools/use-live-problem.ts`). Make blocks still reads the code again.
- If the blocks change while the code is edited, like a drag or an undo, Make blocks waits: the
  tool says so and offers **Load the new code** or **Replace the blocks anyway**
  (`tools/code-editor.tsx`). `stack2` still means the second stack when the code was written,
  so a stack deleted meanwhile passes nothing to another.
- The code is only read, never run. The reader knows only what the tool writes
  (`read-code.ts`, `read-value.ts`): one `async function name(mouse) { … }` per stack, the calls
  and plain JavaScript forms above, values, `//` comments, and `await` and `;` left out or not.
- Anything else, like `+`, `else if`, or a call that isn't on `mouse`, is a problem: the tool
  says which line and what is wrong, and changes nothing. So is a value that doesn't fit its
  slot, by the same checks opening a project file makes (`slot-check.ts`), a block plugged into a plain value block
  like `mouse.number(…)`, a `// !` line as the tool writes it (a
  comment of your own that starts with `// !` is only a comment), a call with the wrong parts (the tool shows how to write it), a Start block that isn't alone in
  its function, a block after an End block, an object like `{ block: 'b1' }` (the way a project links a
  plugged block), and code nested deeper than 200 levels (`code-reader.ts`).
- A slot comes back holding the value written in the code, so a slot that wasn't saved before
  is saved with its default after.

## Code shapes

A **code shape** says how one block is written: its method name, its form, its slots in order
with their slot types and defaults, its mouths, and whether it is a Start, End or plain value
block (`code-shape.ts`).
No two blocks share a method, so each call reads back as one block. The shapes are kept here,
one file for each plugin that owns the blocks, in `shapes/`. `apps/studio/tests/code-shapes.test.ts` checks
every shape against the real block.

| File | Blocks |
|---|---|
| `logic-shapes.ts` | `start`, `action`, `do`, `repeat`, `forever`, `if`, `if-else`, `while`, `until`, `stop`, `wait`, `print`, `set`, `change-by`, `get`, `number`, `text`, `plus`, `minus`, `times`, `divide`, `less`, `more`, `equal`, `and`, `or`, `not`, `random` |
| `turtle-shapes.ts` | `forward`, `back`, `left`, `right`, `set-heading`, `set-xy`, `arc`, `pen-up`, `pen-down`, `clear`, `set-color`, `set-pen-size`, `write`, `x`, `y`, `heading` |
| `music-shapes.ts` | `music.note`, `music.pitch`, `music.rest`, `music.set-instrument`, `music.set-tempo`, `drums.play-drum` |

## Needs

Nothing. It reads the project with `api.program.read()`, shows blocks with
`api.tools.showBlock` and presses Play with `api.tools.play`.

## Services it gives

None.

## Messages it sends

None.
