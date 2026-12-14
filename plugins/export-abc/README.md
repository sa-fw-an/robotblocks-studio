# export-abc plugin

Adds "ABC sheet music" to Settings › Project › Export…. It saves `<title>.abc`, a short text form
of sheet music that many websites and programs show and play.

## What the file holds

- Up to 10 minutes of the program: a `forever` program is cut there.
- A header: the title, the unit length `L:1/16`, the tempo, one `V:` line for each part, and the
  first part's key.
- Each part as a voice that sets its own meter, key and clef, four bars to a line.
- Accidentals only where the key and the bar don't already give them, as ABC carries them to the
  bar line.
- Chords in `[ ]`, ties as `-`, rests as `z`, tuplets as `(3:2:3`. A pitch of a chord tied on its
  own has its `-` inside the brackets, right after it: `[C-E]2`.
- Drum parts on a percussion clef, each drum on its staff line. The percussion line is a voice
  with one staff line (`clef=perc stafflines=1`), its sound named above the note (`"^gong"`)
  where the sound changes.

## Needs

- `music` and `score`: the score service reads one headless render.

## Services it gives

None.

## Messages it sends

None.
