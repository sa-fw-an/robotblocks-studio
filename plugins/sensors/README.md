# sensors plugin

Blocks that react to the world outside the program: the keyboard, the mouse on the stage and clicks on turtles, and a question the user answers by typing. Copied from v3's Sensors palette (`js/blocks/SensorsBlocks.js`).

## Blocks

| Palette | Blocks |
|---|---|
| Sensors | Starts `when-key-pressed`, `when-clicked`, `when-turtle-clicked`, `when-cursor-over`, `when-cursor-out`, `when-cursor-down`, `when-cursor-up`; values `key`, `key-code`, `mouse-x`, `mouse-y`, `mouse-down`, `time`, `pixel-color`, `answer`; command `ask` |

- The Start blocks use outside triggers, so a run keeps listening until Stop (06 §6.1). Before Play, nothing happens.
- `when-key-pressed` runs for its key (either case), or any key when its slot is empty. Space, Escape and keys the editor or a text box uses never arrive (they are the app's).
- The turtle Starts (v3's `click`, `cursor over`, `cursor out`, `cursor button down`, `cursor button up` events) name a turtle by the name ensemble's blocks use for it (like "Yertle 2", or a `set-name`), or by its start block's name when ensemble is off, or any turtle when empty. A turtle is found by its sprite id, `turtle.` and its stack's top block id.
- `key-code` is v3's `keyboard`: the old browser key code (65 for A, 37 for ←); reading it uses it up, so it is 0 until the next key. `key` is the key itself and stays.
- `time` is the thread's run time in seconds, so a run always gives the same times.
- `pixel-color` is the hue of the stage under this thread's turtle (at home if it hasn't moved).
- `ask` shows its question in a dialog and waits; `answer` gives this thread's last answer, a number when it reads as one (as v3's `input` and `input value`).

## Needs

- `stage`: the `stage.pointer` service for the mouse and clicks, and `stage.sprites` to find a turtle for `pixel-color`.
- Optional `ensemble`: the `ensemble` service names a clicked turtle the way the ensemble blocks do.

## Services it gives

- `sensors`, for its own blocks: the last key, the key code, the pointer, the colour at a point, and the questions. While a headless render runs blocks (`api.engine.isRendering()`, asked at each use) every value is the default (no key, no pointer, hue 0) and a question is answered with 0 at once (v3's answer before any) (07 §13.2).

## Messages it sends

None.

## Pieces

- `sensors.ask` in the status bar: while a question waits, it opens the window's dialog box with the question, a text box that takes the focus, OK and Cancel. Enter answers too; Cancel or Escape answers with nothing typed. Stop takes waiting questions away.

## Triggers

`keyPressed`, `stageClicked`, `turtleClicked`, `cursorOver`, `cursorOut`, `cursorDown`, `cursorUp`, all outside triggers.
