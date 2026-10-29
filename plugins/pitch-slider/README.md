# pitch-slider plugin

The Pitch Slider: sliders over a range of frequencies, heard as they move, kept as notes.
Rewritten from v3's `widgets/pitchslider.js` and its `pitchslider` block (`blocks/WidgetBlocks.js`).

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `pitch-slider` (Start, trigger `tool`): a click opens the Pitch Slider |

The palette shows it holding hertz 392, as v3's does. Each `music.hertz` block inside gives one
slider, as in v3, whose pitch slider reads only hertz blocks. Without one there is a single slider
at 392 Hz.

## The tool

- Each slider stands upright, low at the bottom, from an octave below its starting frequency to
  an octave above, with its frequency in hertz above it.
- **Dragging** a slider changes the frequency smoothly and plays short tones as it moves.
- The **arrow keys** on a slider, and **Move up** and **Move down**, move to the next semitone
  of equal temperament (counted from the bottom of its range); **Shift** with an arrow moves an
  octave. **Reset** goes back to the starting frequency. Each plays one beat at the project's
  tempo (`music.tempo`), through the `sound` service.
- **Save as action** writes an action named `slider` (`slider1`… when taken) holding a 1/8
  `music.note` with a `music.hertz` for each slider, as v3 saves each slider, in one edit step.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, and the project's tempo.
- `sound`: plays the tones.
- `logic`: the action it writes.

## Services it gives

None.

## Messages it sends

None.
