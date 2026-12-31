# stage plugin

The stage: the one shared picture that turtles and other plugins draw on, in time with the sound. It owns the drawing, the background, the grids and the `color` value type. It only draws the lines, fills, text and sprites it is asked to.

## Blocks

| Palette | Blocks |
|---|---|
| Stage | `set-background`, `show-grid`, `scroll`, values `fixed-color`, `left`, `right`, `top`, `bottom`, `width`, `height` |

`fixed-color` is a colour picked with the colour picker, to plug into any colour slot.

## Stage units

The stage is 1200 by 900 stage units, not pixels. The origin is in the middle and y goes up.
The canvas fills the stage card and keeps the 4:3 shape, so resizing the card scales the drawing
but never moves it. `scroll` moves the view; the edges move with it.

## Painting

The stage piece paints on three canvases, one over the other: the backdrop (background colour and
grid), the drawing, and the sprites on top (`stage-painter.ts`). A usual screen frame paints only the
drawings that are new since the last frame. A new background or grid paints only the backdrop, so a
project that changes its background often never paints its drawing again. A `clear`, a `scroll`, a
resize and Play paint every drawing again, since each moves or removes drawings: the drawing
canvas holds only what is in view, so a scroll back must paint what had slid out. `pixel-color`
reads the drawing canvas, and where nothing is drawn the backdrop canvas, so it sees the
background and grid lines too (`pointer-watch.ts`). Where the screen shows the background,
`pixel-color` gives the background itself, since turning red, green and blue back into hue, shade
and grey comes out a little different (`stage-pointer.ts`). That background is always the project's:
where the screen shows the theme's backdrop instead, the backdrop pixel counts as clear, so a dark
theme never changes what a block reads.
The SVG export does not paint: it writes every drawing since the last clear as vector shapes.

## Colours

A colour is three numbers, each 0 to 100: hue, shade and grey (`StageColor` in `services.ts`).
Hue wraps around; shade and grey are clamped. The CSS colour comes from a small formula in
`color-formula.ts`, worked out in OKLCH (`oklch.ts`), a colour space where equal steps look equal.
Hues keep their usual meaning (0 red, 10 orange, 20 yellow, 40 green, 70 blue, 90 purple), but every hue
is bright at shade 50, and grey 100 is the most colour the screen can show. A colour slot reads:

- a number as a hue, with shade 50 and grey 100, like a new turtle;
- text like `70, 50, 100` as hue, shade and grey;
- text like `#ff0000` as the nearest hue, shade and grey, in whole numbers.

The colour picker has rings for hue, shade and grey, a box for any colour, a swatch, and a button for each named colour (white, grey, black and the six hues). A named colour sets the slot at once.

## Animated GIFs

A canvas shows only the first frame of a GIF, so the stage decodes animated GIFs itself
(`gif-read.ts`, `gif-lzw.ts`, `gif-frames.ts`, from the GIF89a spec): every frame, its delay,
transparency, what each frame leaves behind (disposal) and the loop count. Each sprite remembers the
run time its picture first showed; moving it keeps that time, and a new picture or costume starts
again. The frame painted is the one due that long after (`sprite-frames.ts`):

- Run time, not page time, picks the frame, so Pause and Step hold it, and an export shows the same
  frame at the same run time every time. After the program ends the clock runs on, so a GIF keeps
  playing on screen.
- A delay of 0 or 1 hundredths shows for 10, as in browsers.
- No loop count plays once, a loop count of 0 plays forever, and a count of N plays N + 1 times, as
  in browsers. Both looping marks count, `NETSCAPE2.0` and the older `ANIMEXTS1.0`. A GIF that has
  finished keeps its last frame.
- The PNG export shows the frame at the render's end time; a video shows the frame due at each of
  its frames.

The stage piece decodes each GIF once and keeps the frames until another project opens. A still
GIF, any other picture, or a GIF the stage can't read is loaded by the browser. A `data:`
picture, like a camera snapshot, is let go as soon as no sprite has it, as after Play, so a camera
shown again and again doesn't fill memory. While a sprite's new picture loads, the sprite keeps the
last one that loaded, so it doesn't blink.

## Sprite effects

A plugin may book a short effect on a sprite (`playEffect` on `stage.sprites`, booked as
`stage.effect`), like the turtle swelling as it plays a note. It lasts the seconds the plugin gives:

- `grow` makes the sprite up to 1.2 times its size and back, along half a sine wave, so it starts and
  ends with no jump.
- `rise` floats the sprite up 30 stage units as it fades away. It stays faded until the plugin takes
  it off.

On a screen set to reduce motion (`prefers-reduced-motion`), the stage piece moves and resizes
nothing: a `grow` lights the sprite up and back instead, by painting a faint copy on top that adds
its light, and a `rise` doesn't show. A video and the PNG export are for anyone, so they always show
the effects in full.

Each sprite has only its newest effect. Moving the sprite keeps it; taking the sprite off, or Play,
ends it. Like a GIF's frame, run time picks how an effect looks (`sprite-effects.ts`), so Pause and
Step hold it, the stage paints on every screen frame only while one runs, a video shows each frame's
look, and the PNG export shows the look at the render's end time.

## Needs

Nothing.

## Services it gives

- `stage`: books drawings and sprites at run times, gives the stage edges, reads values as colours, and gives a colour's screen red, green and blue (`colorToRgb`). Types in `services.ts`. Each line, fill and text may name an `owner`, an id the caller picks, like a turtle's stack; a `clear` with an owner takes away only that owner's drawings, and a `clear` without one takes away all. A line with `isGrowing` and an owner is not added to the drawing: it shows over the drawing, on the sprite canvas, until that owner's next drawing takes its place, so a line can grow across time and still end as one line, with no overlapping pieces. Picture exports leave growing lines out. Stop shows every booked drawing at once, so a growing line gets its whole line; the `stopped` hook then drops any growing line left, so the picture, the exports and the turtles agree. Every change is booked with `api.time.bookVisual`, never drawn at once. While a headless render runs blocks (`api.engine.isRendering()`, asked at each use, so a render never changes what a live run sees), every change is recorded instead, as the bookings listed in `StageBookings`, so picture exporters see what Play would have drawn. The render moves its own middle and sprites, so nothing changes on screen, even with `scroll`. Each sprite has a `layer`: `scene` sprites, like a shown picture, are painted under `actor` sprites, like turtles, each oldest first, and the pointer hits actors first.
- `stage.picture`: the stage's own picture rules, for picture exporters. `pictureNow` gives a copy of what the stage shows on screen now, and `paintNow` paints it, sprites as they show at the run time now, for the exporters that save the stage as it is. It gives the CSS colour of a stage colour, the picture a render's bookings end with (from a fresh stage, with the default background when no block set one), and paints that picture onto a canvas exactly as the stage piece does, sprites included, as they show at the render's end time. For a video, `startFilm` paints the stage frame by frame as live play shows it at each run time: each booking shows whole at its run time, as on screen. It keeps the stage piece's three layers, the backdrop, the drawing and the sprites on top, so each frame paints only the new drawings, then copies all three layers onto the video's canvas.
- `stage.sprites`: dresses a sprite in another picture by its id (a costume, like a turtle's avatar, booked as `stage.costume`), books a short effect on a sprite (see Sprite effects), says where a sprite was last booked, so another plugin can put things beside it, and moves a shown sprite at once while stopped (`placeNow`, like undoing a drag). Play takes every costume and effect off.
- `stage.grids`: shows a grid another plugin makes in place of the stage's own, like music's staffs. A row grid is plain data: lines across the whole view at fixed heights, then words, boxes and shapes (SVG path data) held to the left or right edge of the view, so after `scroll` the lines still reach across and the marks stay in view. Grid words are always written left to right, so `-12.5` reads the same on a right-to-left page. It is booked like any change (`stage.rowGrid` in a render), painted in the PNG export like the stage's own grids, and left out of the SVG export like them. A `show-grid` block puts a stage grid back. `offerGrids` lists a plugin's grids in the stage window's View menu, under a heading, like music's staffs.
- `stage.viewMenu`: `offerSwitch` adds another plugin's on/off choice to the stage window's View menu, ticked while its `isOn` says yes.
- `stage.pointer`: the pointer over the stage view, for the sensors plugin. `read()` gives where it is in stage units and whether a button is down (after it leaves the stage, its last point with the button up); `listen()` hears down, up, click, and entering or leaving a sprite (a sprite is hit within a square as wide as its size); `colorAt()` reads the painted picture, or the background where nothing is drawn, and `rgbAt()` gives the same point's screen red, green and blue; a see-through pixel is mixed with the background behind it. `letDrag()` lets the user drag the sprites a rule says yes to: a press on one grabs it, it follows the pointer once the pointer has gone 10 stage units (so a shaky tap is still a click), only its picture moves (nothing is booked), and a drag is not a click; letting go tells the rule where the sprite was dropped. The cursor shows `grab` over such a sprite and `grabbing` while it moves. The stage view takes the pointer while a button is down, so a drag keeps going past the edge, and a finger on the stage never scrolls the page. Only the stage view on screen moves it, so a headless run never sees it.

## Messages it sends

- `stage.drew`: a run has drawn its first line, shape, words or picture. On a phone, Play then brings the stage forward.
- `stage.cleared`: the user pressed Clear, so plugins can forget what the stage showed, like the turtles' start places.

## Pieces

- `stage.stage` in the stage space: the drawing, with sprites on top. Painted once per batch of due changes.
- `stage.view` in the `stage.buttons` space: the View button in the stage window's header. Its menu ticks what is on. First come the switches other plugins offer, like the turtle's Wrap, then the grids: none, Cartesian, polar and both, then the grids other plugins offer. The chosen grid shows at once, while the program is stopped too. It is not booked and not saved: it stays on screen through Play until Clear, a block, the menu or another project changes it.
- `stage.clear` in the `stage.buttons` space: the Clear button. It asks first, and while a program runs the question says it stops first. Then it stops a running program and starts the stage fresh, as opening a project does: no drawing, no sprites, the default background, the view home and no grid. Blocks are not touched. Alt+E (the `stage.clear` shortcut) asks the same question (`clear-question.ts`).

## Settings

- `stage.keepDrawing` (project, default off): Play keeps the drawing, background and view.
- `stage.background` (project, default "Follow the app's look"): the background before a block sets one. Following the look, the screen shows the theme's backdrop (the `stage.backdrop` colour name: white, or dark in Dark), while the project, its exports and `pixel-color` count it as white. A colour the project chose always wins.

## Run hooks

- `reset`: takes every sprite off the stage. Unless "keep drawing" is on, it also clears the drawing, puts back the default background and moves the view home.
- `stopped`: drops any growing line still on the stage.

## Messages it listens to

- `program.opened`: another project opened, so the stage starts fresh, as Play does with "keep drawing" off, and the grid goes back to none. Play keeps the grid; the grid belongs to the project that showed it.
