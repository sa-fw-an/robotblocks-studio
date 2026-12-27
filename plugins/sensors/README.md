# sensors plugin

Blocks that react to the world outside the program: the keyboard, the mouse on the stage and clicks on turtles, and a question the user answers by typing.

## Blocks

| Palette | Blocks |
|---|---|
| Sensors | Starts `when-key-pressed`, `when-clicked`, `when-turtle-clicked`, `when-cursor-over`, `when-cursor-out`, `when-cursor-down`, `when-cursor-up`; values `key`, `key-code`, `mouse-x`, `mouse-y`, `mouse-down`, `time`, `pixel-color`, `pixel-red`, `pixel-green`, `pixel-blue`, `answer`; command `ask` |

- The Start blocks use outside triggers, so a run keeps listening until Stop. Before Play, nothing happens.
- `when-key-pressed` runs for its key (either case), or any key when its slot is empty. Escape and keys the editor or a text box uses never arrive (they are the app's). The key blocks say `readsKeys`, so while a run goes Space arrives too, instead of playing or stopping.
- The turtle Starts (click, pointer over, pointer out, button down and button up) name a turtle by the name ensemble's blocks use for it (like "Yertle 2", or a `set-name`), or by its start block's name when ensemble is off, or any turtle when empty. A turtle is found by its sprite id, through the turtle plugin's `stackOfSprite`. The started stack runs as that turtle: the turtle's stack is its home stack, so its turtle and media blocks act on the turtle under the pointer.
- `key-code` gives the old browser key code (65 for A, 37 for ←); reading it uses it up, so it is 0 until the next key. `key` is the key itself and stays.
- `time` is the thread's run time in seconds, so a run always gives the same times.
- `pixel-color` is the hue of the stage under this thread's turtle (at home if it hasn't moved). `pixel-red`, `pixel-green` and `pixel-blue` give each part of that colour from 0 to 100, like the pen's. A see-through drawing is mixed with the background behind it.
- `ask` shows its question in a dialog and waits; `answer` gives this thread's last answer, a number when it reads as one.

## Needs

- `stage`: the `stage.pointer` service for the mouse and clicks.
- Optional `ensemble`: the `ensemble` service names a clicked turtle the way the ensemble blocks do.
- Optional `turtle`: its `drivenStack` says which turtle the pixel blocks read under, so inside ensemble's `as-thread` it reads under the named turtle, and its `read` says where that turtle is now, even inside a note, whose moves the turtle's picture shows only later. Its `stackOfSprite` says which turtle the pointer is on. Without it, the pixel blocks read at home and the turtle Starts never start.

## Services it gives

- `sensors`, for its own blocks: the last key, the key code, the pointer, the colour at a point (as a colour and as red, green and blue), and the questions. While a headless render runs blocks (`api.engine.isRendering()`, asked at each use) every value is the default (no key, no pointer, hue 0, each colour part 0) and a question is answered with 0 at once, the answer before any.

## Messages it sends

None.

## Pieces

- `sensors.ask` in the status bar: while a question waits, it opens the window's dialog box with the question, a text box that takes the focus, OK and Cancel. Enter answers too; Cancel or Escape answers with nothing typed. Stop takes waiting questions away. A loop (Loop this part) asks each question once: a waiting one stays, and later passes use its answer.

## Triggers

`keyPressed`, `stageClicked`, `turtleClicked`, `cursorOver`, `cursorOut`, `cursorDown`, `cursorUp`, all outside triggers.
