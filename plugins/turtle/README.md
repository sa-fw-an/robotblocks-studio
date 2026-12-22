# turtle plugin

One turtle for each stack, which moves and draws with its pen as its stack runs. Every turtle goes back to its start place on Play.

## What it adds

- **Graphics palette:** `forward`, `back`, `left`, `right`, `set-heading`, `set-xy`, `arc`, `bezier`,
  `control-point-1`, `control-point-2`, `clear`, `wrap` (holder), and the values `x`, `y`, `heading`.
  Also `get-value` and `set-value`, which read and change the turtle by a key (see "Turtle values").
- **Pen palette:** `pen-up`, `pen-down`, `set-pen-size`, `set-color`, `set-hue`, `set-shade`, `set-grey`,
  `set-translucency`, `fill` (holder), `hollow-line` (holder), `set-font`, `write`, and the values
  `color`, `shade`, `grey`, `pen-color` (all three as one colour), `pen-size`, and `pen-red`, `pen-green`, `pen-blue` (each part of the pen colour from 0 to 100, through the stage's `colorToRgb`).
- **Shared memory:** one turtle per stack, by the stack's top block id. Play makes it fresh, so every
  turtle starts again at its start place (home, the centre facing up, unless one is saved), pen down, size 5, shade 50, grey 100,
  and a pen colour by turtle number (0, 10, 20…). A clicked stack keeps its turtle where it stopped. `clear` sends it to the centre.
- **Plugin data:** `startPlaces`, a start place `{ x, y, heading }` for each stack, by its top block id (`start-places.ts`).
- **Thread memory:** which turtle the thread drives, and what the `fill`, `hollow-line` and `wrap`
  mouths have switched on.
- **Project setting:** `wrapAtEdges`, on for new projects; an upgrade step to version 2 turns it off in older ones.
- **Stage View menu:** Wrap (`wrap-switch.ts`), offered through `stage.viewMenu`, switches `wrapAtEdges` as one undoable step.
- **Run hooks:** `reset` takes the old turtles off the stage. `threadStarted` puts a `start` stack's turtle at its start place on the stage as soon as its thread starts, before any block runs. A stack with no `start` block shows its turtle the first time the turtle moves. While stopped, each `start` stack's turtle already waits there, from when its project opens or its block is added until the stack is deleted (`waiting-turtles.ts`).

Arcs and curves are drawn as many short straight steps. An arc takes one step for each 5 degrees. A bezier takes more steps the more it bends: at least 12, and 3 times the square root of how much longer the way through its control points is than the straight way (`curves.ts`).

A `fill` keeps the corners of each part drawn without lifting the pen; a pen-up move starts a new
part, so separate shapes are never joined. It fills all parts as one shape at the end of its mouth,
leaving out any part of fewer than 3 corners.

Each line, fill and text a turtle draws names its stack as its `owner`, so `clear` takes away only
that turtle's drawing; other turtles' drawings stay.

A turtle's memory changes at once. Only the picture is booked, at the thread's run time, through the
stage service, so drawing lines up with the sound.

## Wrapping at the edges

The project setting `wrapAtEdges` (full name `turtle.wrapAtEdges`, shown in Settings) says what a
turtle does at the stage edge. On, a turtle that goes off one edge comes back on at the other side.
Off, the turtle goes on off the stage and only the part of its line on the stage is drawn. A `wrap`
block overrides the setting for the blocks inside it. Nothing wraps inside a `fill`: a cut shape can't fill.

New projects wrap. Projects saved before the setting came (turtle version 1) stopped at the edge,
so opening one runs an upgrade step that turns the setting off, and it draws as it always did. A
project from the old app lists no plugin versions, so no upgrade runs and it wraps, as it did there.

## Turtle values

`get-value` gives one of the turtle's values by its key: `x`, `y`, `heading`, `color` (the hue),
`shade`, `grey`, `pen-size` and `font`, the same as the matching value block. Three more keys read
what this thread has played, through the music plugin's `music` service: `notes-played` (whole notes
so far), `note-value` and `pitch-number`. With music off, those three stop the thread with a kind error.

`set-value` changes one of the first eight keys and does just what that key's set block does, through
the same code (`turtle-setting.ts`): `x` and `y` move like `set-xy` (and draw with the pen down),
`heading` turns like `set-heading`, `color` takes a colour or a hue like `set-color`. Shade and grey
stay from 0 to 100 and pen size at 0 or more, like those blocks' slots. The music keys can't be set.
Both work on this thread's turtle; to reach another, put them inside ensemble's `as-thread`.

## Moves inside a note

Moves and turns inside a `note` take the note's time, as in `note 1 { forward 200 }`, which draws
its line over one whole note (`note-steps.ts`). While the note's blocks run, music says the thread
is building a note (`isBuilding`), so each `forward`, `back`, `arc`, `bezier`, `set-xy`, `left`,
`right` and `set-heading` changes the turtle's memory at once but keeps its lines and path in thread
memory instead of booking them. When music plans the note it gives its start and end
(`listenToTimes`), and the turtle books what it kept, one after another, each over an equal share of
the note. Each share is drawn in pieces about 50 ms apart (at most 64). Each piece books the line
from its start up to where the turtle has got to as a growing line, which takes the place of the one
before, and the last piece books the whole line, so the picture and the SVG end with one line per
move. Each piece also moves the turtle's picture along; a turn turns it a little each piece:
`right` and `left` all the way, so `right 360` spins once, and `set-heading` the short way round. An `arc` turns with its angle, and a `bezier` turns to its
new heading the short way round, as the turtle goes along. The lines grow in the order the turtle went: with wrap on, up to the edge, then on
from the other side, where the turtle's picture jumps (`travel.ts`).

A `fill` inside a note fills its shape, and `write` writes its words, when the last move kept before
it ends, so the outline is whole and the turtle is where the words go; with no move kept before it,
it draws as the note starts. `clear` inside a note still happens as the note starts, and drops its
turtle's moves kept earlier in that note; moves of another turtle it drives stay. Blocks that ask where the turtle is, like `pixel-color` and media's
`show`, ask the `turtle` service, so they see where the kept moves end. Inside a `tie`, `tuplet`,
`define-mode` or `map-pitch-to-drum`, moves happen at once, as music plans no note for them while
their blocks run.

## Playing turtles

When a thread plays a note or a drum hit, the turtle it drives shows it, so you can see which
turtles are playing (`playing-turtle.ts`):

- The turtle swells to 1.2 times its size and back over 0.25 s (the stage's `grow` effect). A fast
  tune pulses on every note; a long note pulses once, as it starts.
- A small ♪ in the turtle's shell colour (`note-mark-picture.ts`) appears up and to the right of the
  turtle, clear of it so a click still finds the turtle, and floats up as it fades over 0.8 s (the
  stage's `rise` effect), then leaves the stage. At most three ♪ float over one turtle at once, so
  quick tunes and many turtles stay light.

The ♪ shows where the turtle is as the note starts, before the moves inside the note take it on.
Both are booked at the note's run time, never on a page timer, so Pause holds them, Step moves them
on, and a headless render records them for the Stage video and PNG exports. On a screen set to
reduce motion, the stage brightens the turtle instead and shows no ♪. Music tells the turtle of each
note through its `music.notes` service, because a headless render sends messages to no listener.
A turtle not on the stage, and a note with no pitch or drum, show nothing.

## Finding a turtle's stack

While the program is stopped, clicking or tapping a turtle on the stage glides the editor to the
turtle's stack and makes its top block glow (`api.tools.showBlock`, `stack-showing.ts`). While a run
goes on, paused too, a click belongs to the program, so `when turtle clicked` stacks (sensors) work
as before; a program that listens for clicks keeps running until Stop. The turtles are painted on
the stage's canvas, so they can't take keyboard focus, and there is no key for this yet.

## Dragging a turtle

While the program is stopped, a turtle can be dragged to another place on the stage with the mouse or a finger (`turtle-dragging.ts`, through `stage.pointer`'s `letDrag`). The pointer shows a grab hand over a turtle. A press that moves only a little is still a tap, which shows the stack. While a run goes on, paused too, turtles can't be dragged.
Dropping a turtle saves where it lies as its stack's start place, in whole stage units, as one edit step that undo takes back; the heading saved before stays.
Play, and a headless run for an export, start that stack's turtle there. The same step drops places of stacks that were deleted, and Play ignores any left.
While stopped, an undo or redo that changes a place moves that turtle on the stage at once (`stage.sprites`' `placeNow`). The stage's Clear forgets every place, as one edit step.
An old project's start blocks bring their saved turtle place and heading through the importer.

## Needs

- `stage`: the turtles draw on it, booking each line and each move of their picture at its run time. The stage gives the edges for wrapping and reads colours. `stage.sprites` finds a turtle on the stage and books its effects. `stage.pointer` tells it of clicks on a turtle and lets it be dragged. `stage.viewMenu` shows its Wrap.

## Optional needs

- `music`: its `music.notes` service tells the turtle of each note played, so the turtle shows it
  plays, and of each note's times, so moves inside a note draw across it. Without music, turtles only move and draw.
  Its `music` service gives `get-value` what the thread has played, for the music keys.

## Services it gives

- `turtle` (`services.ts`), for ensemble's blocks and the tour: `read` a stack's turtle (x, y, heading, hue;
  a finished thread's turtle keeps its last values), `drivenStack` and `drive` (which stack's
  turtle a thread drives, for `as-thread`), `writing` (the pen and font `write` uses, for media's
  `show`), `drawAfterMoves` (inside a note, keeps a drawing like `show`'s words to draw with the
  moves before it, as `write` does), `moveTo` another stack's turtle, and `setShellHue`
  (the shell colour of the turtle's picture), `spriteId` and `stackOfSprite` (a turtle's stage
  sprite id, and back, for media's `costume` and the sensors' pointer Starts), and `picture` (the image the stage shows for a
  turtle number, so the welcome tour's turtle slide is the real turtle).

## Messages it listens to

- `stage.cleared`: forgets every start place. `program.changed`: moves a turtle whose start place changed, while stopped.

## Messages it sends

- `turtle.moved`: each `forward`, `back`, `left`, `right`, `arc`, `set-heading`, `set-xy` and
  `bezier` says what it did: `thread`, `block`, `kind` (`forward`, `back`, `left`, `right`, `arc`,
  `setHeading`, `setXY` or `bezier`) and the numbers it used: `amount` (steps or degrees), `angle`
  and `radius` for `arc`, `heading`, or `x` and `y`, and for `bezier` the `length` of its curve. It also says where the turtle was and where it
  went, `from` and `to` (each `{ x, y, heading }`, after any wrap), and `isPenDown`, for the Live
  score's path strip. A move through the `turtle` service sends none.
