# mode-wheel plugin

The Mode wheel tool: a wheel of the steps of the octave, 12 or any number of equal steps from 5 to
55. Turn steps on and off to make your own mode, hear it, and keep it as a `define-mode` block.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `mode-wheel` (Start, trigger `tool`): a click opens the Mode wheel |

A `music.set-key` block inside `mode-wheel` picks the mode the wheel starts from, any of music's
modes. A `music.set-temperament` to one of music's equal temperaments, like `equal-19`, or to one of
its tunings made of ratios, like `just`, picks the wheel's tuning, and the mode is set in it. Without
either it starts from the last mode and tuning used in this browser, else from major in 12 steps.
The mode on the wheel is kept in the project for the tool block, and comes back while the blocks
inside it are the same.

## The tool

- Each wedge is one step above the tonic: its note in a tuning made of ratios (like D♭), in solfège
  from do in 12 equal steps, else numbered from 0. The tonic is always in.
- **Steps to the octave** picks the tuning: 5 to 55 equal steps, or one of music's tunings made of
  ratios (just intonation, Pythagorean, the 12-note meantone, and the 1/3- and 1/4-comma meantones
  with 19 and 21 notes), listed by music's `music.tuning` service. Music's equal temperaments (5, 7,
  12, 17, 19 and 31 steps) come first, since a mode in one of them can become blocks; the other equal
  steps can be heard, exported and imported. A named mode stays the same mode in the new tuning,
  counted by fifths in equal steps (major in 19 steps is 3 3 2 3 3 3 2) and by its note names in a
  meantone of 19 or 21 notes, so C♯ is not D♭. Any other mode moves each note to the nearest new
  step, and notes that meet count once. Each tuning remembers its last mode while the tool is open:
  going back to it brings that mode back. **Undo** takes each change back.
- **Play** plays the mode up, the octave, then down, 1/3 s a note. Turning a step on plays it.
  Previews use the electronic synth from middle C: in equal steps step 1 of 19 is a 19th of an octave
  above 261.6 Hz; in a tuning made of ratios each step plays at music's own ratio above the hertz
  music gives C4 there (264 Hz in just intonation).
- **Turn left** and **Turn right** turn the wheel a step, and on until a note reaches the tonic.
  **Invert** mirrors the wheel around the tonic. **Clear** keeps only the tonic. **Undo** goes back
  one change.
- The window follows the tool recipe: **Play** is the main action, first, then **Make blocks**
  and **Undo**. The ⋯ menu holds **Clear**, **Save as .scl file**, **Save as .json file** and
  **Import a .scl or .json file**, the same words as the Temperament tool's. The wheel sits beside its controls when the window is wide, and above
  them, smaller, when it is narrow. The status line names the mode, how many notes it has, and the
  steps between them, like `2 2 1 2 2 2 1`. In the tools list it is under Pitch and scales, in
  the tone blocks' colour; steps in the mode take that colour on the wheel too.
- Chips pick the six modes most used (major, minor, dorian, mixolydian and the two pentatonics);
  **Load a mode** lists the named modes, from music's `music.modes` service, in the order
  music gives them, in the wheel's steps. Picking one sets the wheel to it; **Undo** takes it back.
- **Your modes** saves the wheel's mode, its steps and tuning, under the name typed (`own-modes.ts`). The
  browser keeps them, so every project has them. A name puts its mode back on the wheel, **Replace** writes
  over the mode of that name, and after a delete **Put it back** returns it.
- The middle names the mode: the first mode in that list with the same steps, else a saved mode with
  them, else custom.
- **Save as .scl file** writes each pitch above the tonic in cents, the tuning's own, ending with
  the octave at 1200.00. **Save as .json file** writes `{ name, edo, pattern }`, where `edo` is the
  steps to the octave and `pattern` the steps between the notes, plus `temperament` in a tuning
  made of ratios. Both are named after the picked mode, else the name typed.
- **Import a .scl or .json file** reads a `.scl` or `.json` file, only as text, never run. What stands in
  a `.scl` file after the pitches it counts is left out. Its pitches must
  each land on a step (within half a cent), rising to the octave. A `.scl` file doesn't say its
  steps, and a mode on 12 steps fits 24 too, so it lands on the wheel's own steps when it fits there
  (a just .scl file on a wheel in just intonation), else on the fewest equal steps from 5 to 55 that
  fit. A `.json` file's `edo` must be 5 to 55 and its `pattern` must add up to it; it keeps the
  wheel's tuning when its `temperament` and `edo` are the wheel's, else it is equal steps. The wheel takes the mode and its steps, as one change Undo takes back,
  and the name box takes its name. A file that breaks these rules changes nothing, and the tool says
  why: any other tuning made of ratios belongs in the Temperament tool.
- **Make blocks** writes `define-mode` with the name typed, holding one `music.pitch` per step,
  in letters from C4, in one edit step: one undo takes it back. In other steps it writes
  `set-temperament` to that equal temperament first, from C4, then `define-mode` holding one
  `music.pitch-number` per step, since there a pitch number is one step. It is off for step counts
  music has no temperament for, and the tool says which it has. In a tuning made of ratios it writes
  `set-temperament` to it, then `define-mode` with one `music.pitch` per step, named by the tuning's
  own notes. There `define-mode` counts semitones, so in the 19- and 21-note meantones a mode with
  both C♯ and D♭ keeps only one of them; every mode of 7 letters plays in tune.

## Needs

- `tools`: the Tool blocks palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, the `music.modes` service for the named modes in any
  number of steps or tuning, its equal temperaments and the note names of each tuning, the
  `music.tuning` service for its temperaments, their ratios and the hertz of C4 in each, and the
  `music.words` service for the modes' names, the same as on `set-key`.
- `sound`: plays the previews.

## Services it gives

None.

## Messages it sends

None.
