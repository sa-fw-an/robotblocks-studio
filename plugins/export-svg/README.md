# export-svg plugin

Adds **Stage drawing (SVG)** to the project menu's Export…. It runs the project headless, as the other exporters do, and saves the stage's drawing at the end of the run as an SVG file: the background, then every line, fill (one `path`, a closed part for each shape) and text as vector shapes, so the picture stays sharp at any size.

It also adds **Stage drawing as it is now (SVG)**, which runs nothing: it saves what the stage shows on screen right now, through the stage's `pictureNow`. Use it for a drawing that depends on the live run, like sensors or a person's clicks, or one kept from many Plays with "keep drawing" on. The replay export stays the first choice, since it gives the same file for the same project every time.

The SVG is 1200 by 900, one unit per stage unit, showing the part of the stage that is in view after any `scroll`. Sprites, like turtles and animated GIFs, and grids are left out: the file holds only what was drawn. Words come from the project, so they are always written as escaped text, never as markup. Spaces show as on the stage, also at the ends or several in a row (`xml:space`, written only where it is needed), and control signs that would make the file invalid are left out.

## Blocks

| Palette | Blocks |
|---|---|
| Extras (`logic.extras`) | `save-svg` (Command): saves the stage's drawing as it is now as an SVG file named in its `file` slot. `no-background` (Command): leaves the background out of the SVG files this run saves. |

The save block waits until the run is heard at its place, then saves what the stage shows, as
"as it is now" does. `no-background` sets a flag in the run's shared memory (`memory.ts`), which
the save block reads. Nothing is saved in a headless run.

## Needs

- `logic`: the blocks sit in its Extras palette.
- `stage`: its `stage.picture` service replays the render's stage bookings into the final picture, or gives the picture on screen now, and turns stage colours into CSS colours, so the SVG shows what Play shows.

## Services it gives

- `export-svg`: `saveWhenHeard(fileName, runTime, hasBackground)` saves the stage when the run is heard at that time, for the plugin's own save block.

## Messages it sends

None.

## Exporters

- `export-svg.svg`: `.svg`, `image/svg+xml`. Numbers are rounded to two decimals, so the same project gives the same file every time (golden files in `apps/studio/tests/export-svg/`).
- `export-svg.svg-now`: `.svg`, `image/svg+xml`. The stage as it is now, with no run.
