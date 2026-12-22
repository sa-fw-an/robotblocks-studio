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
- **Dragging** a slider holds one tone that glides with it, and ends when it is let go
  (`holdNow`, `bendNow` and `releaseNow` of the `sound` service).
- The **arrow keys** on a slider, and **Move up** and **Move down**, move by one **Step size**: a
  semitone, a quarter tone, 10 cents or 1 cent (12, 24, 120 or 1200 equal steps to the octave, counted
  from the bottom of its range). The browser keeps the choice. **Shift** with an arrow moves an octave. **Reset** goes back to the starting frequency. Each plays one beat at the project's
  tempo (`music.tempo`), through the `sound` service.
- **Play** is the main action, first: it plays each slider's frequency in turn, each as long as
  the 1/8 note Save as action writes, as a `sound` preview booked on the sound clock. The
  sounding slider is outlined, and Play turns into Stop while it plays.
- The window follows the tool recipe: the sliders share the window's width, wrapping when it is
  narrow, and each track fills its height. The status line says how to move a slider, which
  slider is playing, or, after **Save as action**, what it made and that Undo takes it back. In the tools list it is under Pitch and scales, in the pitch blocks' colour.
- **Save as action** writes an action named `slider` (`slider1`… when taken) holding a 1/8
  `music.note` with a `music.hertz` for each slider, in one edit step.
- **Record** remembers every slide until **Stop recording**: the pitch once each sixteenth note at the
  project's tempo, a rest while no slider is held, and a pitch that stays as one long note
  (`slide-path.ts`). The recorded slides show as a line of pitch over time, to play or delete.
  **Make blocks** writes each slide as `music.note`s in a `music.glide` of 1/16, so it sounds as it
  was drawn. While those blocks are there, **Update blocks** writes over them.
- The sliders and the recording are kept in the project for the tool block. The sliders come back while
  the hertz blocks inside it are the same (`saved-sliders.ts`).

## Needs

- `tools`: the Tool blocks palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, and the project's tempo.
- `sound`: plays the tones, and Play's preview with `playPreview`.
- `logic`: the action it writes.

## Services it gives

None.

## Messages it sends

None.
