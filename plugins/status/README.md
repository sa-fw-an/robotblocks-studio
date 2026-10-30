# status plugin

The Status tool: a live table with a row for each running turtle (thread) and a column for each
value the blocks inside the status block pick. Rewritten from v3's `widgets/status.js`.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `status` (Start, trigger `tool`): a click opens the Status tool |

## The tool

- It reads `api.engine.listThreads()` four times a second on a page timer. Each row shows the
  thread's name, its run time in seconds, and its fields. Stopped, it says nothing is running.
- As in v3, the blocks inside the status block pick the columns: each `logic.print` there adds a
  column for the value block plugged into it. A `logic.get` shows that variable; `turtle.x`,
  `turtle.y` and `turtle.heading` show where the thread's turtle is; `music.current-pitch`,
  `music.whole-notes-played`, `music.current-meter`, `music.tempo` and `music.key` show music's
  fields. A value block shows the status field of its own full name, so any plugin can add one.
  Changes to these blocks show at once, even while the tool is open.
- With none picked, the columns are every field any running thread shows, like `music.tempo`.
- Plugins give the fields through `showInStatus` and `statusFields` in their `memory.ts` (06 §5.1):
  music lists its own, turtle gives `x`, `y` and `heading`, and logic gives each variable by its
  name key. The plugin has words for these fields; any other field shows its short name.
- Values are read by their plain shape: a fraction shows as `1/4`, a pitch as `sol 4`, a value
  not set yet (like a tempo that follows the master tempo) as `–`, anything else as its parts.

## Needs

- `tools`: the Tools palette, and the `tools` service to read the blocks inside the status block.

## Services it gives

None.

## Messages it sends

None.
