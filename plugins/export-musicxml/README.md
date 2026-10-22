# export-musicxml plugin

Adds "MusicXML sheet music" to Settings › Project › Export…. It saves `<title>.musicxml`, which
notation programs like MuseScore open as sheet music.

## What the file holds

- A MusicXML 4.0 partwise score: one `<part>` for each part of the score, named after its thread.
- The first bar of each part sets the divisions, key, time signature and clef; the first part also
  sets the tempo. The last bar ends with a final bar line.
- Divisions are the fewest that give every note a whole number of them, so tuplets are exact.
- Ties as `<tie>` and `<tied>`, tuplets as `<time-modification>` and `<tuplet>`, chords with
  `<chord/>`.
- Drums as `<unpitched>` notes on their staff lines, in a part with a percussion clef.

## Needs

- `music` and `score`: the score service reads one headless render.

## Services it gives

None.

## Messages it sends

None.
