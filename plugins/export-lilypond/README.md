# export-lilypond plugin

Adds "LilyPond sheet music" to Settings › Project › Export…. It saves `<title>.ly`, which
[LilyPond](https://lilypond.org) turns into printed sheet music.

## What the file holds

- Up to 10 minutes of the program: a `forever` program is cut there.
- A project that plays no notes makes no file: the score service warns there is nothing to save.
- A muted or soloed-out stack is left out, as in every export: exports follow what you hear.
- The meter as a bar holds it, by the score service's `meterNumbers`: 2 beats of 3/8 is 6/8.
- Pitches between two keys are written at the nearest key. They are listed in a comment at the
  top of the file, with how many cents each is off, and a warning says to look there.
- Octave clefs as `\clef "bass_8"` and `\clef "treble^8"`, with the notes at their sounding pitch.
- A header with the project title, then one music block for each part of the score: clef, key,
  time signature, then one bar per line, each ending in a `|` bar check.
- Pitches as LilyPond names: `fis'` is F♯4, `bes,` is B♭2. Chords in `< >`, ties as `~`, rests as
  `r`, tuplets as `\tuplet 3/2 { … }`. A pitch of a chord tied on its own has its `~` inside the
  brackets, right after it: `<c'~ e'>4`.
- Drum parts in `\drummode` with LilyPond's drum names, on a drum staff. Each drum staff brings its
  own `drumStyleTable`, so each drum has the head and place of the score's drum key. The percussion
  line is a one-line drum staff whose sounds are named above the notes (`^\markup \small "gong"`)
  where the sound changes; LilyPond has no drum names for most of them, so they share
  `hiwoodblock`.
- A `\score` block with a staff for each part, named after its thread, and `\midi`.

## Needs

- `music` and `score`: the score service reads one headless render.

## Services it gives

None.

## Messages it sends

None.
