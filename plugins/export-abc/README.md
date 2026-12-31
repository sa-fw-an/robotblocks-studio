# export-abc plugin

Adds "ABC sheet music" to the project menu's Export…. It saves `<title>.abc`, a short text form
of sheet music that many websites and programs show and play.

## What the file holds

- Up to 10 minutes of the program: a `forever` program is cut there.
- A project that plays no notes makes no file: the score service warns there is nothing to save.
- A muted or soloed-out stack is left out, as in every export: exports follow what you hear.
- The meter as a bar holds it, with the numbers the score gives: 2 beats of 3/8 is 6/8.
- Pitches between two keys are written at the nearest key. They are listed in a comment at the
  top of the file, with how many cents each is off, and a warning says to look there.
- A header: the title, the unit length `L:1/16`, the tempo, one `V:` line for each part, and the
  first part's key.
- Each part as a voice that sets its own meter, key and clef, four bars to a line. An octave clef
  is `clef=bass-8` or `clef=treble+8`; ABC players sound its notes an octave from where they are
  written, so each note is written an octave up (bass-8) or down (treble+8).
- Notes under one beam with no space between them, by the beam rule of the score service: `C2E2 G4`.
- Accidentals only where the key and the bar don't already give them, as ABC carries them to the
  bar line.
- Chords in `[ ]`, ties as `-`, rests as `z`, tuplets as `(3:2:3`. A pitch of a chord tied on its
  own has its `-` inside the brackets, right after it: `[C-E]2`.
- The words sung on the notes, as the score service finds them, in a `w:` line for each verse under
  each line of music: `Twin-kle star *`, where `*` is a note with no words of its own. A sign with
  a meaning there, like `|`, is written full-width.
- Volume marks and note marks: a dynamic as `!p!`, a crescendo from `!<(!` to `!<)!` and a
  decrescendo from `!>(!` to `!>)!`, an accent as `!accent!`, staccato as `.`, a slur in `( )`.
- Drum parts on a percussion clef, each drum on its staff line. The percussion line is a voice
  with one staff line (`clef=perc stafflines=1`), its sound named above the note (`"^gong"`)
  where the sound changes.

## Blocks

| Palette | Blocks |
|---|---|
| Extras (`logic.extras`) | `save-abc` (Command): saves the music this run played so far as an ABC file named in its `file` slot. |

The save block waits until the run is heard at its place, then saves the notes every thread
played before it, through the score service's `readWhenHeard`, as the Export menu would write
them. Once a stack runs the score's `record-notation` block, it saves only the recorded notes. It saves no volume marks, since a live run keeps no sound bookings, and it saves nothing in
a headless run, like an export of a project that holds it.

## Needs

- `music` and `score`: the score service reads one headless render, or what the live run played.
- `logic`: the save block sits in its Extras palette.

## Services it gives

None.

## Messages it sends

None.
