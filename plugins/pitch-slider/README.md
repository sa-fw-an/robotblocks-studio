# pitch-slider plugin

The Pitch slider: sliders over a range of frequencies, heard as they move, kept as notes.
Its block is `pitchslider`.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `pitch-slider` (Start, trigger `tool`): a click opens the Pitch slider |

The palette shows it holding hertz 392. Each `music.hertz` block inside gives one
slider; the tool reads only hertz blocks. Without one there is a single slider
at 392 Hz.

## The tool

- Each slider stands upright, low at the bottom, from an octave below its starting frequency to
  an octave above, with its frequency in hertz above it.
- **Dragging** a slider changes the frequency smoothly and plays short tones as it moves.
- The **arrow keys** on a slider, and **Move up** and **Move down**, move to the next semitone
  of equal temperament (counted from the bottom of its range); **Shift** with an arrow moves an
  octave. **Reset** goes back to the starting frequency. Each plays one beat at the project's
  tempo (`music.tempo`), through the `sound` service.
- **Play** is the main action, first: it plays each slider's frequency in turn, each as long as
  the 1/8 note Save as action writes, as a `sound` preview booked on the sound clock. The
  sounding slider is outlined, and Play turns into Stop while it plays.
- The window follows the tool recipe: the sliders share the window's width, wrapping when it is
  narrow, and each track fills its height. The status line says how to move a slider, which
  slider is playing, or, after **Save as action**, what it made and that Undo takes it back. In the tools list it is under Pitch and scales, in the pitch blocks' colour.
- **Save as action** writes an action named `slider` (`slider1`… when taken) holding a 1/8
  `music.note` with a `music.hertz` for each slider, in one edit step.
- The sliders are kept in the project for the tool block, and come back while the hertz blocks inside
  it are the same (`saved-sliders.ts`).

## Needs

- `tools`: the Tool blocks palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, and the project's tempo.
- `sound`: plays the tones, and Play's preview with `playPreview`.
- `logic`: the action it writes.

## Services it gives

None.

## Messages it sends

None.
