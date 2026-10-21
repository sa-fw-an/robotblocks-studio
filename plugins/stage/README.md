# stage plugin

The stage: the one shared picture that turtles and other plugins draw on, in time with the sound. It owns the drawing, the background, the grids and the `color` value type. It has no idea turtles exist.

Its blocks are not built yet: this folder holds the plugin's label and its service types, so
the Step 3 lanes can build against them.

## Needs

Nothing.

## Services it gives

- `stage`: books drawings and sprites at run times, gives the stage edges, and reads values as colours. Types in `services.ts`.

## Messages it sends

None yet.
