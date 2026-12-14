# temperament plugin

The Temperament tool: see and hear each step of a tuning system, with its ratio and cents, change
music's custom temperament, and keep it as a `set-temperament` block.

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
  (2 to the power step over steps, or a chain of meantone fifths). The 1/3 and 1/4 comma meantones
  (19 and 21 steps) and the custom ratios come from music's `music.tuning` service.
- The circle: the octave once round, 0 at the top. A tick for each semitone of equal
  temperament below the octave, and a dot for each step at its cents. With a custom octave of 3/1
  (1902 cents) there are 20 ticks. The table gives each step's ratio, cents, hertz from the base pitch,
  and the nearest equal semitone with how many cents off it is.
- Pressing a dot or a step's button plays it. **Play all** plays up every step, the octave (the
  custom octave for `custom`), then down, 0.3 s each, on the electronic synth. The base pitch's hertz comes from music's
  `music.tuning` service: what a note on it plays in that temperament, with the project's A4
  setting, so C4 is 264 Hz in just intonation. Each step sounds as the blocks play it.
- **Make blocks** writes `music.set-temperament` with the temperament and base pitch, in one
  edit step: one undo takes it back. The base pitch is written in letters spelled for the project's
  key setting, through music's `music.key` service: B♭ in F major, not A♯.
- The base pitch list and the table's nearest semitones are named as music names them: spelled for
  the project's key, in the person's pitch names, like ti♭ 4 in F major. A changed key shows at
  once, as the tool draws again after each project change.
- **Edit as custom** copies the temperament shown into music's custom temperament and shows it.
- For `custom`, each step's ratio (like `6/5` or `1.2`) and cents can be typed; the first step,
  1/1, stays. **Add step** puts a step halfway, in cents, after the picked step (or across the
  widest gap when none is picked). **Remove step** takes the picked step out.
- Each of these is one edit step that sets music's `custom-temperament` project setting, so one
  undo takes it back, and an undo shows in the open tool at once. Music checks each list: 1/1
  first, each ratio higher than the last, all below the octave. A list that breaks this is not
  saved, and the tool says why.
- The custom temperament repeats at music's `custom-octave` setting (2/1 unless changed); every
  other temperament repeats at 2/1. Cents are always true cents (1200 to 2/1), as in `.scl`
  files. Add step's last gap and Equal divisions run up to the custom octave. **Edit as custom**
  from another temperament sets the custom octave back to 2/1, in the same edit step.
- **Load a .scl file** reads a Scala file (the common file for tunings) into the custom temperament
  and shows it, in one edit step. The file is only read as text, never run: a description line, a
  count, then one pitch a line, as cents (`701.955`, with a dot) or a ratio (`3/2`, or `2` for
  2/1); lines starting with `!` are comments, and words after a pitch are left out. The last pitch
  is where the scale repeats: it becomes the custom octave, so a file ending in `3/1` loads with
  a custom octave of 3/1, in the same edit step. A file that breaks these rules changes nothing,
  and the tool says what is wrong. The description is not kept.
- **Save as .scl file** downloads the temperament shown as `temperament-<name>.scl`: its pitches
  above 1/1, then its octave (2/1, or the custom octave). A ratio written as a fraction stays one; any other is written in cents, to
  6 decimals, so loading the file gives back the same ratios.
- **Equal divisions** (custom only): from one step to another, the steps between
  are replaced by the number of divisions in equal steps of cents. The step after the last is the
  octave. From a step to itself makes a fresh equal temperament of that many steps, dividing the
  octave the custom temperament repeats at. At most 57 divisions. One edit step.
- **Octave space** (custom only): type a new ratio for the custom
  temperament to repeat at, like `3/1`, and press **Change octave**. Each step keeps its share of
  the octave in cents, so a step halfway up stays halfway up. The ratio must be above 1/1. One
  edit step sets the steps and music's `custom-octave` setting.
- Not built: other edit modes (a ratio repeated, dragging on the circle), `.json`
  files, and more than one custom temperament.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, the `music.tuning` service for its temperaments and
  their base pitch's hertz, and `music.key` to spell and name pitches.
- `sound`: plays the steps.

## Services it gives

None.

## Messages it sends

None.
