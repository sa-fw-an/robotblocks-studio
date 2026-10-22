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
  group until they add up to a plain value, as in v3, and stay whole in the bar they start in.
- A note that crosses a bar line is split there and tied. A length no single note head can show,
  like 5/16, becomes tied note heads. Rests are never tied.
- The key is the stack's first `music.set-key` block, else the project's key settings. The meter
  is the thread's first `music.meterChanged`, else the meter setting. The tempo is the first
  `music.tempoChanged`, else the tempo setting.
- Drums use v3's short names (`sn`, `bd`, `hh`…) and sit on the usual drum staff lines.

## Not yet

- Key, meter and tempo changes in the middle of a part, and pickups.
- Slurs, staccato, crescendo and other markings.

## Needs

- `music`: the score is made from music's messages.

## Services it gives

- `score`: `read(project, render)` gives the score. Types in `services.ts`.

## Messages it sends

None.
