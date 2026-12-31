# temperament plugin

The Temperament tool: see and hear each step of a tuning system, with its ratio and cents, change
music's custom temperament or make named ones, and keep it as a `set-temperament` block.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `temperament` (Start, trigger `tool`): a click opens the Temperament tool |

A `music.set-temperament` block inside `temperament` picks the temperament and base pitch the
tool starts with; a text block plugged into its temperament names a named temperament. Without
one it shows equal temperament from C4.

## The tool

- Temperaments, by music's names: `equal`, `just`, `pythagorean`, `meantone` (quarter-comma),
  `equal-5`, `equal-7`, `equal-17`, `equal-19`, `equal-31`, `meantone-third`, `meantone-quarter`
  and `custom`, then the project's named temperaments, shown by their own names. The list, every
  temperament's ratios and the custom ratios come from music's `music.tuning` service, so the tool
  shows what the blocks play. A named temperament an undo takes away shows as `equal`. Just and Pythagorean are written
  as fractions, as music gives them; the others as decimals.
- The circle: the octave once round, 0 at the top. A tick for each semitone of equal
  temperament below the octave, and a dot for each step at its cents. With a custom octave of 3/1
  (1902 cents) there are 20 ticks. The table gives each step's ratio, cents, hertz from the base pitch,
  and the nearest equal semitone with how many cents off it is.
- Pressing a dot or a step's button plays it. **Play all** plays up every step, the octave (the
  custom octave for `custom`), then down, 0.3 s each, on the electronic synth. The base pitch's hertz comes from music's
  `music.tuning` service: what a note on it plays in that temperament, with the project's A4
  setting, so C4 is 264 Hz in just intonation. Each step sounds as the blocks play it.
- **Make blocks** writes `music.set-temperament` with the temperament and base pitch, in one
  edit step: one undo takes it back. For a named temperament, a `logic.text` block with its name
  is plugged into the temperament slot. The base pitch is written in letters spelled for the project's
  key setting, through music's `music.key` service: B♭ in F major, not A♯.
- The base pitch list and the table's nearest semitones are named as music names them: spelled for
  the project's key, in the person's pitch names, like ti♭ 4 in F major. A changed key shows at
  once, as the tool draws again after each project change.
- **Edit as custom** copies the temperament shown into music's custom temperament and shows it.
- **New temperament…** asks for a name and makes a named temperament from the one shown (its
  steps and octave; changes held in the preview included), then shows it. **Rename…** (only while
  a named temperament is shown) gives it a new name. Each is one edit step. A name that is empty,
  taken, or one of music's own temperament names is refused, and the dialog says so. Renaming
  also changes, in the same edit step, every `set-temperament` block and the temperament setting
  that name the old one.
- Everything below that says custom also works on a named temperament shown, changing only it.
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
- The window follows the tool recipe: **Play all** is the main action, first, then **Make blocks**.
  The ⋯ menu holds **Edit as custom** (off while custom is shown), **New temperament…**,
  **Rename…**, **Import a .scl or .json file**, **Save as .scl file** and **Save as .json file**. The circle sits beside the table when
  the window is wide and above it when narrow; the table scrolls on its own, so the window never
  scrolls sideways. The status line names the temperament, its steps and the base pitch with its
  hertz. In the tools list it is under Pitch and scales, in the tone blocks' colour.
- **Import a .scl or .json file** reads a Scala file (the common file for tunings) into the
  temperament shown when the tool can change it (custom or named), else into the custom one, and
  shows it, in one edit step. A file is applied at once, even while the preview is on. The file is only read as text, never run: a description line, a
  count, then one pitch a line, as cents (`701.955`, with a dot) or a ratio (`3/2`, or `2` for
  2/1); lines starting with `!` are comments, and words after a pitch, or after the
  counted pitches, are left out. The last pitch
  is where the scale repeats: it becomes the custom octave, so a file ending in `3/1` loads with
  a custom octave of 3/1, in the same edit step. A file that breaks these rules changes nothing,
  and the tool says what is wrong. The description is not kept.
- A `.json` file holds `name`, `pitchNumber` (how many steps) and `ratios`: numbers from 1 up,
  each higher than the last, ending with the octave. Importing one sets the steps and
  octave of the same temperament a `.scl` file would, in one edit step; a file that breaks these rules changes nothing, and the tool
  says what is wrong. **Save as .json file** writes the temperament shown in the same shape.
- **Save as .scl file** downloads the temperament shown as `temperament-<name>.scl`: its pitches
  above 1/1, then its octave (2/1, or the custom octave). A ratio written as a fraction stays one; any other is written in cents, to
  6 decimals, so loading the file gives back the same ratios.
- **Equal divisions** (custom only): from one step to another, the steps between
  are replaced by the number of divisions in equal steps of cents. The step after the last is the
  octave. From a step to itself makes a fresh equal temperament of that many steps, dividing the
  octave the custom temperament repeats at. At most 57 divisions. One edit step.
- **Ratio repeated** (custom only): stack one ratio, like `3/2`, from 1 to 56 times. Each stacked
  ratio is folded into the octave and added as a step, unless that step is already there; 3/2
  eleven times from 1/1 gives the 12 Pythagorean steps. With an octave of 2/1 the steps stay
  exact fractions while they are small enough to read, else they are written as decimals. One
  edit step.
- **Dragging a step on the circle** (custom only) moves it to where it is let go, in one edit step.
  Each custom step but 1/1 is a slider too: the arrow keys move it 1 cent, or 10 with Shift. A
  move that passes a neighbouring step is refused, like a typed one.
- **Octave ratio** (custom only): type a new ratio for the custom
  temperament to repeat at, like `3/1`, and press **Change octave**. Each step keeps its share of
  the octave in cents, so a step halfway up stays halfway up. The ratio must be above 1/1. One
  edit step sets the steps and music's `custom-octave` setting.
- **Hear changes before applying** (a switch over the changes): while it is on, each change is
  held. The tool shows the held changes, and the steps and Play all play it, but the project
  doesn't change. **Apply** puts every held change in as one edit step, so one undo takes them all
  back; **Cancel** drops them. Picking another temperament, turning the switch off, or closing the
  tool drops them too. **Make blocks** is off until held changes are applied or cancelled, as its block
  plays the saved steps. A held change is checked as a saved one is, and refused the same way.

## Needs

- `tools`: the Tool blocks palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, the `music.tuning` service for its temperaments and
  their base pitch's hertz, and `music.key` to spell and name pitches.
- `sound`: plays the steps.
- `logic` (optional): the text block that names a named temperament. With it off, that block is grey, and offers to turn it on when it runs.

## Services it gives

None.

## Messages it sends

None.
