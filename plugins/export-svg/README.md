# export-svg plugin

Adds **Stage drawing (SVG)** to Settings › Project › Export…. It runs the project headless, as the other exporters do, and saves the stage's drawing at the end of the run as an SVG file: the background, then every line, fill (one `path`, a closed part for each shape) and text as vector shapes, so the picture stays sharp at any size.

The SVG is 1200 by 900, one unit per stage unit, showing the part of the stage that is in view after any `scroll`. Sprites, like turtles and animated GIFs, and grids are left out: the file holds only what was drawn. Words come from the project, so they are always written as escaped text, never as markup.

## Needs

- `stage`: its `stage.picture` service replays the render's stage bookings into the final picture and turns stage colours into CSS colours, so the SVG shows what Play shows.

## Services it gives

None.

## Messages it sends

None.

## Exporters

- `export-svg.svg`: `.svg`, `image/svg+xml`. Numbers are rounded to two decimals, so the same project gives the same file every time (golden files in `apps/studio/tests/export-svg/`).
