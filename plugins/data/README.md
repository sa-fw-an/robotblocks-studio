# data plugin

A heap of values for each stack, and dictionaries of named values.

## Blocks

| Palette | Blocks |
|---|---|
| Heap | `push`, `pop`, `index`, `set-entry`, `length`, `is-empty`, `empty`, `reverse`, `heap`, `show-heap`, `save-heap`, `set-heap`, `load-heap`, `load-heap-from-web`, `save-heap-to-web` |
| Dictionary | `set`, `get`, `dictionary`, `show-dictionary`, `save-dictionary`, `set-dictionary`, `load-dictionary` |

How they behave:

- `pop` on an empty heap gives 0, and `get` gives 0 for a missing dictionary or key.
- Dictionary names match like variable names, whatever their case and spaces.
- Any dictionary name or key works, like `constructor`, except `__proto__`, which `set`
  stops with a kind message.
- `index` and `set-entry` count from 1; `index -1` is the last value. A place past the end
  first fills the gap with 0. Places are kept from 1 to 1,000.
- A heap or a dictionary goes in and out of blocks as JSON text, like `[1, "sol"]` or
  `{"key": 0}`. `heap`, `dictionary` and the `show` blocks give that text; `set-heap` and
  `set-dictionary` read it. A fraction is written as a number, like `0.5`.
- `save-heap` and `save-dictionary` give the person a `.json` file to keep. A headless run,
  like an export, saves nothing.
- `load-heap` and `load-dictionary` read a JSON or text file added to the project (with the
  media plugin's "Add a picture, sound or data file…" button). Before Play, the plugin reads
  every such file in a file slot (`api.assets.read`), so the blocks never wait. A file this
  browser lacks stops the block with "missing file".
- `load-heap-from-web` reads a heap from a web address, and `save-heap-to-web` sends the heap
  there as JSON text, posted as plain text so the browser sends it without asking the other site
  first. Like the web-links plugin's addresses, only this app's own site and the server's
  (`api.server.address()`) are allowed; another site stops the block with a kind error and is
  never fetched (`web-pages.ts`). What a page gives is only read as JSON: a list becomes the heap,
  and anything else stops the block with "not a heap". The whole run waits for the page
  (`api.engine.holdRunUntil`), up to 10 seconds; no answer, or an error answer, stops the block
  with a kind error. A headless run, like an export, reads and sends nothing.

## Needs

- `logic`: the `show` blocks print through the `logic` service's `print`.
- Optional `turtle`: its `drivenStack` says whose heap to use, so inside ensemble's `as-thread`
  the heap blocks use the named turtle's heap.

## Services it gives

- `data` (`services.ts`): `readHeapEntry(ctx, stack, index)` reads another stack's heap (for
  ensemble's turtle index heap); `saveFile(fileName, text)` and `readFile(file)` are how
  data's own blocks save and load files; `readWebPage(address)` and `sendToWebPage(address, text)`
  are how they read and send a heap at a web address.

## Messages it sends

None.

## Memory

- Shared memory: one heap per stack, by the stack's top block id, like the turtles. A
  finished thread's heap stays readable, and an action uses its caller's heap. Dictionaries,
  by name, shared by every thread like variables; names match whatever their case. Play makes
  both fresh.
