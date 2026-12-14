# code plugin

The Code tool: shows the project's stacks as JavaScript, one line per block. A click on a line
shows its block in the editor.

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
- A block with no code shape, or with one plugged into it, is a `// !` line that names it. Its
  mouths are left out.
- The code is written again after every change to the project, undo and redo included.
- **Copy code** puts the whole code on the clipboard.
- Lines are coloured by a small reader that splits the code into words and signs
  (`code-tokens.ts`). It never runs the code.

## Code shapes

A **code shape** says how one block is written: its method name, its form, its slots in order
with their defaults, and its mouths (`code-shape.ts`). The shapes are kept here, one file for
each plugin that owns the blocks, in `shapes/`. `apps/studio/tests/code-shapes.test.ts` checks
every shape against the real block.

| File | Blocks |
|---|---|
| `logic-shapes.ts` | `start`, `action`, `do`, `repeat`, `forever`, `if`, `if-else`, `while`, `until`, `stop`, `wait`, `print`, `set`, `change-by`, `get`, `number`, `text`, `plus`, `minus`, `times`, `divide`, `less`, `more`, `equal`, `and`, `or`, `not`, `random` |
| `turtle-shapes.ts` | `forward`, `back`, `left`, `right`, `set-heading`, `set-xy`, `arc`, `pen-up`, `pen-down`, `clear`, `set-color`, `set-pen-size`, `write`, `x`, `y`, `heading` |
| `music-shapes.ts` | `music.note`, `music.pitch`, `music.rest`, `music.set-instrument`, `music.set-tempo`, `drums.play-drum` |

## Needs

Nothing. It reads the project with `api.program.read()` and shows blocks with
`api.tools.showBlock`.

## Services it gives

None.

## Messages it sends

None.
