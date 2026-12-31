# export-lilypond plugin

Adds "LilyPond sheet music" to the project menu's Export…. It saves `<file name>.ly`, which
[LilyPond](https://lilypond.org) turns into printed sheet music. The file name comes from
Settings, or else the project title.

## What the file holds

- Up to 10 minutes of the program: a `forever` program is cut there.
- A project that plays no notes makes no file: the score service warns there is nothing to save.
- A muted or soloed-out stack is left out, as in every export: exports follow what you hear.
- The meter as a bar holds it, with the numbers the score gives: 2 beats of 3/8 is 6/8.
- Pitches between two keys are written at the nearest key. They are listed in a comment at the
  top of the file, with how many cents each is off, and a warning says to look there.
- Octave clefs as `\clef "bass_8"` and `\clef "treble^8"`, with the notes at their sounding pitch.
- A header with the score title, dedication, composer, copyright and footer line from
  Settings, then one music block for each part of the score: key, time signature, then one bar
  per line, each ending in a `|` bar check. The clef is set on the part's staff, not in its music block.
- Pitches as LilyPond names: `fis'` is F♯4, `bes,` is B♭2. Chords in `< >`, ties as `~`, rests as
  `r`, tuplets as `\tuplet 3/2 { … }`. A pitch of a chord tied on its own has its `~` inside the
  brackets, right after it: `<c'~ e'>4`.
- The words sung on the notes, as the score service finds them, in a `\lyricmode` block for each
  verse (`partOneVerseOne`), shown under the part's staff. Each note head has its syllable or a `_`,
  tied and slurred notes too, so LilyPond's own rule for held syllables is off (`lilypond-lyrics.ts`).
- Volume marks and note marks: a dynamic as `\p`, a crescendo from `\<` to `\!`, a decrescendo from
  `\>` to `\!`, an accent as `->`, staccato as `\staccato`, a slur in `( )`.
- A pickup (a short first bar) as `\partial`, as a part of a whole note: `\partial 1*1/4`. A bar a
  meter change cuts short starts with one too, since LilyPond counts the beats itself.
- Drum parts in `\drummode` with LilyPond's drum names, on a drum staff. Each drum staff brings its
  own `drumStyleTable`, so each drum has the head and place of the score's drum key. The percussion
  line is a one-line drum staff whose sounds are named above the notes (`^\markup \small "gong"`)
  where the sound changes; LilyPond has no drum names for most of them, so they share
  `hiwoodblock`.
- A `\score` block with a staff for each part, named after its thread, and `\midi`. When the parts'
  bars differ, by a meter, a pickup or a bar cut short, `\layout` and `\midi` move LilyPond's
  `Timing_translator` from the score to each kind of staff in the file, so each staff has its own bar
  lines. The one command for this has another name from LilyPond 2.25.30 on, so it is written out.
- With guitar tablature on, a tab staff under the others, with a voice for each pitch part, or
  a tab staff for each when the pitch parts' bars differ. Drum parts have no tablature.

## Blocks

| Palette                 | Blocks                                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Extras (`logic.extras`) | `save-lilypond` (Command): saves the music this run played so far as a LilyPond file named in its `file` slot, with the settings below. |

The save block waits until the run is heard at its place, then saves the notes every thread
played before it, through the score service's `readWhenHeard`, as the Export menu would write
them. Once a stack runs the score's `record-notation` block, it saves only the recorded notes. It saves no volume marks, since a live run keeps no sound bookings, and it saves nothing in
a headless run, like an export of a project that holds it.

## Settings

In Settings › Blocks and tools › LilyPond export, kept in this browser. The save block uses them too,
except the file name: it saves under the name in its `file` slot.

- **Score title**: written as the title in the header, quoted safely. Empty uses the project
  title.
- **File name**: the name of the file the Export menu saves. A `.ly` typed at the end is left off,
  since the file always gets one. Empty uses the project title.
- **Author**: written as the composer in the header. Empty leaves it out.
- **Dedication**: written above the title. Empty leaves it out.
- **Copyright**: written at the foot of the first page. Empty leaves it out.
- **Footer line**: the tagline at the foot of the last page. Empty uses "Made with RobotBlocks
  Studio".
- **Make a MIDI file too**: on by default. Off leaves out `\midi`, so LilyPond makes only the
  printed music.
- **Add guitar tablature**: off by default. On adds the tab staff.

## Needs

- `music` and `score`: the score service reads one headless render, or what the live run played.
- `logic`: the save block sits in its Extras palette.

## Services it gives

None.

## Messages it sends

None.
