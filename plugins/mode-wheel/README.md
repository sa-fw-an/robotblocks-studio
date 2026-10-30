# mode-wheel plugin

The Mode wheel tool: a wheel of the 12 steps of the octave. Turn steps on and off to make your
own mode, hear it, and keep it as a `define-mode` block. Rewritten from v3's
`widgets/modewidget.js`.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `mode-wheel` (Start, trigger `tool`): a click opens the Mode wheel |

A `music.set-key` block inside `mode-wheel` picks the mode the wheel starts from, any of music's
modes. Without one it starts from the last mode used in this browser, else from major.

## The tool

- Each wedge is one step above the tonic, named in solfège from do. The tonic is always in.
- **Play** plays the mode up, the octave, then down, 1/3 s a note, as v3 does. Turning a step on
  plays it. Previews use the electronic synth, in equal temperament from middle C.
- **Turn left** and **Turn right** turn the wheel a step, and on until a note reaches the tonic.
  **Invert** mirrors the wheel around the tonic. **Clear** keeps only the tonic. **Undo** goes back
  one change.
- **Load a mode** lists v3's 43 modes, from music's `music.modes` service, in the order of v3's
  mode picker. Picking one sets the wheel to it; **Undo** takes it back.
- The middle names the mode: the first mode in that list with the same steps, else custom.
- **Make blocks** writes `define-mode` with the name typed, holding one `music.pitch` per step,
  in letters from C4, in one edit step: one undo takes it back.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, and the `music.modes` service for v3's list of modes.
- `sound`: plays the previews.

## Services it gives

None.

## Messages it sends

None.
