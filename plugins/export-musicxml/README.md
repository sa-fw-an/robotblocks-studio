# export-musicxml plugin

Adds "MusicXML sheet music" to the project menu's Export…. It saves `<title>.musicxml`, which
notation programs like MuseScore open as sheet music.

## What the file holds

- Up to 10 minutes of the program: a `forever` program is cut there.
- A project that plays no notes makes no file: the score service warns there is nothing to save.
- A muted or soloed-out stack is left out, as in every export: exports follow what you hear.
- The meter as a bar holds it, with the numbers the score gives: 2 beats of 3/8 is 6/8.
- Bars start together in every part, as MusicXML asks. When the stacks' meters or pickups differ, every part is
  cut into the first part's bars: a note over a new bar line is tied, and a tuplet over one is cut.
- Pitches between two keys are written at the nearest key. They are listed in a comment at the
  top of the file, with how many cents each is off, and a warning says to look there.
- A MusicXML 4.0 partwise score: one `<part>` for each part of the score, named after its thread.
- An octave clef carries `<clef-octave-change>` (-1 under the bass clef, 1 over the treble), with
  the notes at their sounding pitch.
- MusicXML allows only octaves 0 to 9. A part that goes past them is written an octave lower (or
  higher), with a `<transpose>` that says it sounds an octave higher (or lower).
- The first bar of each part sets the divisions, key, time signature and clef; the first part also
  sets the tempo. The last bar ends with a final bar line.
- Divisions are the fewest that give every note a whole number of them, so tuplets are exact.
- Ties as `<tie>` and `<tied>`, tuplets as `<time-modification>` and `<tuplet>`, chords with
  `<chord/>`. Each `<note>` of a chord carries its own tie, so a pitch of a chord tied on its own
  starts its tie on that note only, and the tie stops on the same pitch in the next chord.
- Volume marks and note marks: `<dynamics>`, a `<wedge>` for a crescendo or decrescendo, `<accent/>`,
  `<staccato/>` and `<slur>`.
- A pickup (a short first bar) as measure 0, marked `implicit="yes"`.
- Drums as `<unpitched>` notes on their staff lines, in a part with a percussion clef. Each sound
  is a `<score-instrument>` of its part, named in words, with a `<midi-instrument>` that plays it
  on channel 10 as its General MIDI drum key, and each note points to it with
  `<instrument>`; heads that aren't round have a `<notehead>` (`x`, `diamond`, `triangle`). The
  percussion line is a part with one staff line (`<staff-lines>1</staff-lines>`), its sound named
  above the note in small words where the sound changes.
- The words sung on the notes, as the score service finds them, as a `<lyric>` for each verse, with
  its `<syllabic>`: a whole word, or where in a word the syllable is.

## Blocks

| Palette | Blocks |
|---|---|
| Extras (`logic.extras`) | `save-musicxml` (Command): saves the music this run played so far as a MusicXML file named in its `file` slot. |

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
