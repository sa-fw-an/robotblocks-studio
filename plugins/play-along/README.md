# play-along plugin

The Play along tool: the open project's song comes down to a piano, and a person plays one part of
it while the others play along. It never changes the project.

## Blocks

| Palette               | Blocks                                                                  |
| --------------------- | ----------------------------------------------------------------------- |
| Tools (`tools.tools`) | `play-along` (Start, trigger `tool`): a click opens the Play along tool |

## How it works

**The song** (`read-song.ts`). The tool runs the project headless, cut at 600 seconds as the
exporters are. Each stack that plays a pitch out loud is a _part_; muted stacks and stacks of drums
are not. The notes to press come from `music.notePlayed`, the sounds from the bookings. In a
song with a groove a note is pressed when it is heard. A tied note
is one press. Two pitches that share a key and a start are one press. A pitch between two keys is
played on the nearer key, and still sounds as written. A song with random blocks is rolled once,
when it is read.

**Time** (`song-line.ts`, `steady-clock.ts`). A `SongLine` turns the sound clock into song time.
What is shown and judged is what is _heard_ now: the sound clock less the output delay. The sound
clock moves in steps, so the steady clock follows it on the page's even clock. A press counts at
its event's own time, not when the page gets to it.

**Judging** (`judge.ts`, `practice.ts`). A press plays the nearest open note of its name within 0.2
seconds, early or late, at any speed. Any octave counts, because a row of letters and many small
pianos can't reach every key. One press plays one note, so a chord needs all its keys and a repeated
note a press each. A key held from before plays nothing. How long a key is held is not judged, and a
key the song doesn't ask for is never counted against anyone.

**Wait for me.** The song stands still at each note until all its keys are pressed, and no sound past
that note is booked before then.

**Pause, Resume, a new speed.** All of them start again with one bar of clicks, from the note that was
sounding.

**The summary** (`summary.ts`) counts only notes that came by. It offers at most four ranges of bars
to play again; `cut-song.ts` makes a song of just those, one quiet bar apart.

**The picture** (`tools/draw-lane.ts`) is a canvas as wide as the window that draws only the notes in
sight. With reduced motion the notes stand still and the line moves. A piano wider than the window
scrolls to the next note by itself.

**What stops it.** The program playing, a hidden page, the window put in the tray and a MIDI piano
pulled out all pause the song. Opening another project stops it. An edit waits until the song ends.

The keys are not shared with the `music-keyboard` plugin, which records notes: here a press is judged,
and a letter takes the octave the song asks for.

## Needs

- `tools`: the Tool blocks palette.
- `music`: `music.settings` for the starting tempo, meter and A4, and `music.key` for the names of keys.
- `sound`: `sound` for the keys pressed, and `sound.clock` to book the song in time.
- Optional: `score`, whose `pickupOf` tells of a short bar before bar 1.

## Services it gives

None.

## Messages it sends

None.
