# temperament plugin

The Temperament tool: see and hear each step of a tuning system, with its ratio and cents, and
keep it as a `set-temperament` block. Rewritten from v3's `widgets/temperament.js`.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `temperament` (Start, trigger `tool`): a click opens the Temperament tool |

A `music.set-temperament` block inside `temperament` picks the temperament and base pitch the
tool starts with. Without one it shows equal temperament from C4.

## The tool

- Temperaments, by music's names: `equal`, `just`, `pythagorean`, `meantone` (quarter-comma),
  `equal-5`, `equal-7`, `equal-17`, `equal-19`, `equal-31`. Just and Pythagorean are written as
  ratios; the others are worked out (2 to the power step over steps, or a chain of meantone fifths).
- The circle, as v3's: a tick for each semitone of equal temperament, and a dot for each step at
  its cents, 0 at the top. The table gives each step's ratio, cents, hertz from the base pitch,
  and the nearest equal semitone with how many cents off it is.
- Pressing a dot or a step's button plays it. **Play all** plays up every step, the octave, then
  down, 0.3 s each, on the electronic synth. The base pitch's hertz is equal temperament from
  A4 = 440 Hz.
- **Make blocks** writes `music.set-temperament` with the temperament and base pitch, in one
  edit step: one undo takes it back.
- Not built from v3: editing the steps to make a custom temperament, and `.scl` files. Music's
  custom temperament is a project setting, and a tool can't change another plugin's setting.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes.
- `sound`: plays the steps.

## Services it gives

None.

## Messages it sends

None.
