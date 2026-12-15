# turtle plugin

One turtle for each stack, which moves and draws with its pen as its stack runs. Every turtle goes home on Play.

## What it adds

- **Graphics palette:** `forward`, `back`, `left`, `right`, `set-heading`, `set-xy`, `arc`, `bezier`,
  `control-point-1`, `control-point-2`, `clear`, `wrap` (holder), and the values `x`, `y`, `heading`.
- **Pen palette:** `pen-up`, `pen-down`, `set-pen-size`, `set-color`, `set-hue`, `set-shade`, `set-grey`,
  `set-translucency`, `fill` (holder), `hollow-line` (holder), `set-font`, `write`, and the values
  `color`, `shade`, `grey`, `pen-color` (all three as one colour), `pen-size`, and `pen-red`, `pen-green`, `pen-blue` (each part of the pen colour from 0 to 100, through the stage's `colorToRgb`).
- **Shared memory:** one turtle per stack, by the stack's top block id. Play makes it fresh, so every
  turtle starts again at home: centre, facing up, pen down, size 5, shade 50, grey 100, and a pen
  colour by turtle number (0, 10, 20…). A clicked stack keeps its turtle where it stopped.
- **Thread memory:** which turtle the thread drives, and what the `fill`, `hollow-line` and `wrap`
  mouths have switched on.
- **Run hooks:** `reset` takes the old turtles off the stage. `threadStarted` puts a `start` stack's
  turtle at home on the stage as soon as its thread starts, before any block runs. A stack
  with no `start` block shows its turtle the first time the turtle moves.

Arcs and curves are drawn as many short straight steps. An arc takes one step for each 5 degrees.
A bezier takes more steps the more it bends: at least 12, and 3 times the square root of how much
longer the way through its control points is than the straight way (`curves.ts`).

A `fill` keeps the corners of each part drawn without lifting the pen; a pen-up move starts a new
part, so separate shapes are never joined. It fills all parts as one shape at the end of its mouth,
leaving out any part of fewer than 3 corners.

Each line, fill and text a turtle draws names its stack as its `owner`, so `clear` takes away only
that turtle's drawing; other turtles' drawings stay.

A turtle's memory changes at once. Only the picture is booked, at the thread's run time, through the
stage service, so drawing lines up with the sound.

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

## Needs

- `stage`: the turtles draw on it, booking each line and each move of their picture at its run time.
  The stage gives the edges for wrapping and reads colours. `stage.sprites` finds a turtle on the
  stage and books its effects. `stage.pointer` tells it of clicks on a turtle.

## Optional needs

- `music`: its `music.notes` service tells the turtle of each note played, so the turtle shows it
  plays, and of each note's times, so moves inside a note draw across it. Without music, turtles only move and draw.

## Services it gives

- `turtle` (`services.ts`), for ensemble's blocks and the tour: `read` a stack's turtle (x, y, heading, hue;
  a finished thread's turtle keeps its last values), `drivenStack` and `drive` (which stack's
  turtle a thread drives, for `as-thread`), `writing` (the pen and font `write` uses, for media's
  `show`), `drawAfterMoves` (inside a note, keeps a drawing like `show`'s words to draw with the
  moves before it, as `write` does), `moveTo` another stack's turtle, and `setShellHue`
  (the shell colour of the turtle's picture), `spriteId` and `stackOfSprite` (a turtle's stage
  sprite id, and back, for media's `costume` and the sensors' pointer Starts), and `picture` (the image the stage shows for a
  turtle number, so the welcome tour's turtle slide is the real turtle).

## Messages it sends

- `turtle.moved`: each `forward`, `back`, `left`, `right`, `arc`, `set-heading`, `set-xy` and
  `bezier` says what it did: `thread`, `block`, `kind` (`forward`, `back`, `left`, `right`, `arc`,
  `setHeading`, `setXY` or `bezier`) and the numbers it used: `amount` (steps or degrees), `angle`
  and `radius` for `arc`, `heading`, or `x` and `y`, and for `bezier` the `length` of its curve. It also says where the turtle was and where it
  went, `from` and `to` (each `{ x, y, heading }`, after any wrap), and `isPenDown`, for the Live
  score's path strip. A move through the `turtle` service sends none.
