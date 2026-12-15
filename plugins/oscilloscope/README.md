# oscilloscope plugin

The Oscilloscope tool: the shape of the sound being heard now, as a moving wave.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `oscilloscope` (Start, trigger `tool`): a click opens the Oscilloscope |

## The tool

- On every screen frame it reads the `sound.scope` service and draws the wave in the theme's
  accent colour on its background colour.
- **Zoom in** and **Zoom out** change the zoom by a third; it never zooms out past the
  whole wave. **Pause** keeps the last wave, drawn once and again on each zoom, so zoom still works while paused.
- It shows one wave for each turtle that has sounded, from the sound plugin's scope of each
  thread's sound.

## Needs

- `tools`: the Tools palette.
- `sound`: the `sound.scope` service.

## Services it gives

None.

## Messages it sends

None.
