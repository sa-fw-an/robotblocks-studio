# score plugin

Reads the notes a project plays as sheet music, so the LilyPond, ABC and MusicXML exporters write
the same score. It adds no blocks and nothing on screen.

## How it reads a render

- It takes one headless render: the `music.notePlayed` messages for what played, the `sound.note`
  bookings for the hertz each pitch sounded at, and `run.threadStarted` for each thread's name.
- Each thread gives up to two parts: one for its pitches, one for its drums. A thread that played
  no notes gives none.
- A pitch keeps its name (`sol 4` is G4, `mi♭ 5` is E♭5) when the name matches what sounded.
  Otherwise, as with movable do or a ratio, it is named from its hertz, with flats in a flat key.
- A note value whose bottom has an odd part is in a tuplet: 1/12 is a triplet eighth. Tuplet notes
  group until they add up to a plain value, and stay whole in the bar they start in.
- A note that crosses a bar line is split there and tied. A length no single note head can show,
  like 5/16, becomes tied note heads. Rests are never tied.
- A part starts with the key, meter and tempo its thread set before its first note
  (`music.keyChanged`, `music.meterChanged`, `music.tempoChanged`), else the project's settings.
  The score's tempo is the first part's.
- A key, meter or tempo change later on is written just before the next note, and only when it
  changes something. A meter change starts a new bar, even when the bar before it is not full.
- A pickup is the stack's first `music.pickup` block's typed length. It makes the first bar
  short: LilyPond writes `\partial`, MusicXML marks bar 0 implicit, and ABC just writes the short
  bar. A pickup as long as a bar is ignored.
- Markings come from `music.notePlayed` and, for the volume, from the `sound.note` bookings.
  Staccato and accent go on each note inside `staccato` and `accent`. A slur runs from the first
  to the last note inside `slur`, a hairpin from the first to the last inside `crescendo` or
  `decrescendo`; one note alone gets neither. A dynamic mark (`ppp` to `fff`, each an eighth of
  the volume range, so the starting 50 is `mf`) is written where the volume moves to another
  mark, outside hairpins and accents. Drum parts get no markings.
- Drums use short names (`sn`, `bd`, `hh`…) and sit on the usual drum staff lines.

## Not yet

- Other markings: swing, harmonics, and print blocks as text on the score.
- Notes inside notes as separate voices: a thread plays one note after another, so its part
  never has two notes at once.

## Needs

- `music`: the score is made from music's messages.

## Services it gives

- `score`: `read(project, render)` gives the score, and `placeDrum(instrument)` gives a drum's short
  name and place on a drum staff, for the Live score. Types in `services.ts`.

## Messages it sends

None.
