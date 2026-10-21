# music plugin

Notes, rests, pitch, tempo, meter, key, instrument and volume. It keeps beats as exact fractions and books every note with the sound plugin. The first release has only the core set of about 30 blocks.

Its blocks are not built yet: this folder holds the plugin's label and its service types, so
the Step 3 lanes can build against them.

## Needs

- `sound`: plays every note at its exact time.
- `stage` (optional): for staff grids, which come in Step 4.

## Services it gives

- `music`: lets drums add a drum to the note a thread is building. Types in `services.ts`.

## Messages it sends

None yet.
