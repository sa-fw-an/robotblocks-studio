# temperament plugin

The Temperament tool: see and hear each step of a tuning system, with its ratio and cents, change
music's custom temperament, and keep it as a `set-temperament` block. Rewritten from v3's
`widgets/temperament.js`.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `temperament` (Start, trigger `tool`): a click opens the Temperament tool |

A `music.set-temperament` block inside `temperament` picks the temperament and base pitch the
tool starts with. Without one it shows equal temperament from C4.

## The tool

- Temperaments, by music's names: `equal`, `just`, `pythagorean`, `meantone` (quarter-comma),
  `equal-5`, `equal-7`, `equal-17`, `equal-19`, `equal-31`, `meantone-third`, `meantone-quarter`
  and `custom`. Just and Pythagorean are written as ratios; the tool works out equal and meantone
  (2 to the power step over steps, or a chain of meantone fifths). v3's 1/3 and 1/4 comma meantones
  (19 and 21 steps) and the custom ratios come from music's `music.tuning` service.
- The circle, as v3's: a tick for each semitone of equal temperament, and a dot for each step at
  its cents, 0 at the top. The table gives each step's ratio, cents, hertz from the base pitch,
  and the nearest equal semitone with how many cents off it is.
- Pressing a dot or a step's button plays it. **Play all** plays up every step, the octave, then
  down, 0.3 s each, on the electronic synth. The base pitch's hertz is equal temperament from
  A4 = 440 Hz.
- **Make blocks** writes `music.set-temperament` with the temperament and base pitch, in one
  edit step: one undo takes it back.
- **Edit as custom** copies the temperament shown into music's custom temperament and shows it.
- For `custom`, each step's ratio (like `6/5` or `1.2`) and cents can be typed; the first step,
  1/1, stays. **Add step** puts a step halfway, in cents, after the picked step (or across the
  widest gap when none is picked), as v3 does. **Remove step** takes the picked step out.
- Each of these is one edit step that sets music's `custom-temperament` project setting, so one
  undo takes it back, and an undo shows in the open tool at once. Music checks each list: 1/1
  first, each ratio higher than the last, all below 2/1. A list that breaks this is not saved,
  and the tool says why.
- Not built from v3: v3's other edit modes (equal divisions of a range, a ratio repeated, dragging
  on the circle, octave space), `.scl` and `.json` files, and more than one custom temperament.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, and the `music.tuning` service for its temperaments.
- `sound`: plays the steps.

## Services it gives

None.

## Messages it sends

None.
