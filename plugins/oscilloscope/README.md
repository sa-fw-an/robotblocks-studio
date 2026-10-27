# oscilloscope plugin

The Oscilloscope tool: the shape of the sound being heard now, as a moving wave. Rewritten from
v3's `widgets/oscilloscope.js`.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `oscilloscope` (Start, trigger `tool`): a click opens the Oscilloscope |

## The tool

- On every screen frame it reads the `sound.scope` service and draws the wave in the theme's
  accent colour on its background colour.
- **Zoom in** and **Zoom out** change the zoom by a third, as in v3; it never zooms out past the
  whole wave. **Pause** keeps the last wave; zoom still works while paused.
- It shows one wave for all the sound together. v3 shows one wave per turtle; that needs the
  sound plugin to keep each thread's sound apart.

## Needs

- `tools`: the Tools palette.
- `sound`: the `sound.scope` service.

## Services it gives

None.

## Messages it sends

None.
