# export-png plugin

Adds **Stage picture (PNG)** to Settings › Project › Export…. It runs the project headless, as the other exporters do, and saves a 1200 by 900 picture of the stage at the end of the run: the background and grid, the drawing, and the sprites, like turtles, on top. It is painted by the stage's own painter, so it looks just like the stage.

It also adds **Stage picture as it is now (PNG)**, which runs nothing: the stage's `paintNow` paints what the stage shows on screen right now, sprites as they show at the run time now. Use it for a picture that depends on the live run, like sensors or a person's clicks, or one kept from many Plays with "keep drawing" on. The replay export stays the first choice, since the same project gives the same picture every time.

## Needs

- `stage`: its `stage.picture` service paints the render's stage bookings, or the stage as it is now, onto the plugin's canvas.

## Services it gives

None.

## Messages it sends

None.

## Exporters

- `export-png.png`: `.png`, `image/png`. It paints on an `OffscreenCanvas`, which every browser the app supports has.
- `export-png.png-now`: `.png`, `image/png`. The stage as it is now, with no run.
