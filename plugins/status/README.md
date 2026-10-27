# status plugin

The Status tool: a live table with a row for each running turtle (thread) and a column for each
field plugins list in `showInStatus`. Rewritten from v3's `widgets/status.js`.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `status` (Start, trigger `tool`): a click opens the Status tool |

## The tool

- It reads `api.engine.listThreads()` four times a second on a page timer. Each row shows the
  thread's name, its run time in seconds, and its fields. Stopped, it says nothing is running.
- Columns are every field any running thread shows, like `music.tempo`. The plugin has words for
  the fields the shipped plugins list (today music's); any other field shows its short name.
- Values are read by their plain shape: a fraction shows as `1/4`, a pitch as `sol 4`, a value
  not set yet (like a tempo that follows the master tempo) as `–`, anything else as its parts.
- Unlike v3, it doesn't choose its fields from the blocks inside the tool block: it shows all.

## Needs

- `tools`: the Tools palette.

## Services it gives

None.

## Messages it sends

None.
