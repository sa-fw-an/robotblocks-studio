# export-png plugin

Adds **Stage picture (PNG)** to Settings › Project › Export…. It runs the project headless, as the other exporters do, and saves a 1200 by 900 picture of the stage at the end of the run: the background and grid, the drawing, and the sprites, like turtles, on top. It is painted by the stage's own painter, so it looks just like the stage.

## Needs

- `stage`: its `stage.picture` service paints the render's stage bookings onto the plugin's canvas.

## Services it gives

None.

## Messages it sends

None.

## Exporters

- `export-png.png`: `.png`, `image/png`. It paints on an `OffscreenCanvas`, which every browser the app supports has.
