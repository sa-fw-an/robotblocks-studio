# import-song plugin

Import music: a music file becomes blocks that play the same music, one Start stack for each
part, added in one edit step, so one undo takes them all back. This plugin owns the one window
and the one writer. Each file type is read by its own plugin (a **reader**): `import-midi`,
`import-abc` and `import-musicxml`. A reader turns its file into one plain shape, an imported song, so every file type
becomes blocks the same way.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `import-music` (Start, trigger `tool`): a click opens Import music |

The tool reads nothing from the block's mouth. The tools list opens it too.

## The tool

- **Open from the app:** a music file opened or dropped on the window opens Import music with
  it read and its parts listed. If the window is open, the new file replaces what it showed.
- **Add to project** comes first in the bar. Until a file is read, a drop target fills the window.
- **Choose a music file** opens the browser's file picker, which offers every file ending a reader
  reads. The ending chooses the reader, so `song.MID` is read as MIDI. The file is read at once,
  and its parts are listed in a table: a box to choose each, its name (or "Part 2"), its instrument
  (or Drums), and how many notes and blocks it makes. Every part starts chosen. The status line
  says so when the reader moved notes to a grid.
- **A file of several tunes**, like an ABC tune book, shows a Tune dropdown, named by each tune's
  title (or "Tune 2"). The table lists the chosen tune's parts.
- **Add to project** adds the chosen parts as Start stacks, side by side, in one edit step.
- **Big files:** when the chosen parts make more than 3000 blocks, a warning gives the count. Adding is still allowed.
- **A file that can't be read** is said kindly: an ending no reader reads, a file the browser
  can't read, a song with no notes, a song whose odd note lengths need more than a billion steps a whole note, a song of more than a million blocks, or the reader's own problem, in the reader's own words.
  Nothing is added.

## Readers

A reader plugin needs `import-song` and, in its `start`, calls `addReader` with the file endings
it reads, its `read(bytes)`, and its own `api`, so its problems are said in its own words. `read`
gives the file's songs, each with a title, or the text key of a problem. It must never throw: the
file is the user's own, so anything in it may be wrong.

`addReader` also adds a file opener for those endings with the reader plugin's `api.files`, so
the app's Open a file… and a dropped file open them in Import music. It is the reader plugin's
opener, so its problems are the reader's own text keys, and it goes when the reader plugin stops.
The file opener reads the file, keeps its songs for the window (`opened-songs.ts`), opens the window, and says it handled the file.

## The imported song

The shape is in `services.ts` (`ImportedSong`). Every time is an exact fraction of a whole note
from the start of the song, so a file that writes its notes exactly, like ABC, needs no rounding.

- **Changes:** tempos (quarter notes a minute), meters (beats and beat value), keys (tonic and
  mode) and a pickup (a short first bar, only at the start), each at its time.
- **Parts:** each with a name, our instrument name (like `sound.violin`), whether it is drums, and
  its notes. A note has a start, a length, its MIDI key number (60 is middle C, 60.5 a quarter tone above it), and, when the file
  spells it, its pitch name (like `mi♭ 4`). A drum note has its kit sound, like `snare`. A note
  the file ties into the next one says so (`isTiedToNext`). A note may be staccato, accented, under
  a hairpin (`crescendo` or `decrescendo`), have a volume (0 to 100), and have
  `lyrics`, which become a `logic.print` in the note for each verse.

## How a song becomes blocks

- **Ties first:** a tied note and the note of its key that starts as it ends become one long note,
  before anything else, so a tie across a bar line or a repeat is held once, and only the tied
  pitch of a chord is joined; it is staccato when any note joined is. A tie into no note is dropped.
- **One Start stack for each voice of each part**, so all play together at Play. Most parts have
  one voice. The first voice's stack is named after the part, the next ones "Piano 2", "Piano 3".
  Every voice starts with the song and has every tempo, meter and key change, so they stay together.
- **The start:** the changes at time 0 come first (`set-tempo`, `set-meter`, `set-key`, `pickup`
  for a short first bar), then `set-instrument` holding the notes. A drum part has no instrument and no key.
- **Notes:** the part is cut wherever any note starts or ends. Each piece is one `music.note` with a
  `music.pitch` for each note sounding all through it, low to high, or a `music.rest` when none
  does. So notes that start together become a chord, and gaps become rests.
- **Held notes:** when a long note goes on across a cut, the pieces it goes across sit in one
  `music.tie`, so it is held, not struck again.
- **Voices:** a tie holds every pitch two pieces share, so it can't hold a long note across a cut
  where another key is struck again, like a bass note held under repeated chords. Sheet music
  writes such a note in a voice of its own, and so does the writer: the first voice keeps every note
  it can write with chords, rests and ties. Each note held across a step where a key is struck
  again, and each note that starts while an earlier note of its key still sounds, moves to the next
  voice, which is sorted the same way, and so on until no note is left. Taking notes out of a voice
  never makes a new problem in it, so each voice is right in one pass. A drum part is never split,
  since a drum is never held.
- **Note values** are exact: the song's times are counted in the fewest steps that fit them all,
  like 48 steps a whole note when there are 1/16 notes and eighth-note triplets (1/12).
- **Pitch names:** a pitch the file spells keeps its spelling. Any other is spelled for the key at
  its time, through `music.key`'s `spellPitch`: mi♯ in F♯ major, flats in flat keys, and a minor
  key's raised seventh by the seventh's letter.
- **Changes later in the song** go between the notes, never inside a tie, so every note of a tie
  plays at one tempo. A note held across a change is struck again after it. At one time the last
  change of each kind wins, and a change to what already holds is left out.
- **Staccato, accents, hairpins and volume:** pieces next to each other that play alike share one
  holder for each: `music.set-volume`, then `music.crescendo` or `music.decrescendo` (5 a note, as
  music's own), `music.accent`, then `music.staccato`. An accent or staccato goes inside the volume
  and hairpin holders, so a crescendo keeps growing across an accented note. A piece plays as the notes that start in it:
  staccato or accented when one is (a chord marks it on one note), with the newest one's volume and
  hairpin. A piece with a note held into it or on out of it is never staccato. A rest, and a piece
  a tie holds a note into, play like the piece before, so a held note is never struck again.
- **Tempos** are kept to the hundredth and to 30–1000; a note with no length is left out.

## Needs

- `tools`: the Tool blocks palette, and `addStacksStep` to add every part in one edit step.
- `music`: `music.key`'s `spellPitch`, to name pitches the file doesn't spell; and its blocks.
- `drums`, `logic`: the blocks of the stacks, and each drum's staff place (`drums.names`).
- `sound`: the instrument names shown in the table (`sound.names`).
- `score`: the General MIDI lookups, by the numbers the MIDI exporter writes (`general-midi.ts`).

## Services it gives

- `import-song` (`ImportSongService` in `services.ts`), for readers: `addReader`, `listReaders`,
  `instrumentOf(program)` and `drumOf(key)` (from the score, a drum by its short
  name, like `splash` for 55; else the piano or the kick), and `drumOfKeyAt(key, placed)`, which
  keeps a notation file's placed drum if the key is one of its keys.
- `addSong(song)`: adds every part of a song as Start stacks in one edit step, as **Add to
  project** does, or gives false when its note lengths are too odd to write or it needs too many blocks, for a plugin that makes a song itself, like the AI Tune Maker.
- `drumOnStaff(step, octave, head, isOneLineStaff)`: the kit sound at a place on a drum staff, by
  the drum key the sheet music exporters write (`staff-drums.ts`); an empty head reads as the
  place's main sound, an unused place as the kick, and a one-line staff skips the pedal hi-hat, low tom and high tom places.
- `playOrder(bars)`: the bars in played order, for files with repeats. Repeats pair up as brackets do (`find-repeats.ts`):
  an end sign closes the nearest forward sign still open, or goes back to just after the last repeat or last ending,
  and a repeat inside another plays in full each time the outer one comes round. Each ending (volta)
  plays only on its own passes; with endings, the repeat plays as many times as the largest
  ending number, and at most 16. A repeat that starts in an ending (`:|2 |: … :|`) always plays it.
  - **Jumps:** a bar may hold jump marks. D.C. (da capo) at a bar's end goes back to the start,
    and D.S. (dal segno) to the nearest segno sign before it (or the start when there is none),
    each once, after the bar's own repeat is done. After a jump back, Fine at a bar's end ends the piece, and To Coda goes on to the next coda sign. A file with no To Coda may draw the coda
    sign at both places, so then the first of two coda signs acts as To Coda. A plain D.C. with a
    Fine in the music plays al Fine, and with a To Coda al Coda, as musicians read it.
  - **Repeats after a jump** play once, as the standard rule is: only the last ending plays, unless
    the bar that ends the repeat says it is played again after the jump (`isRepeatedAfterJump`).
  - **Too long:** bars that would play more than 20000 bars, which only a broken file makes (like
    a D.C. in every bar), give no order, so the reader says the file plays too long.
- `timeBars(parts, startChanges)`: the bars' notes and changes in played order, timed from the start of the song. Where play goes back or skips on, the tempo, meter and key written before that bar, in any part, hold again.
- `graceLengths(mainLength, group)`: how long each grace note before a main note plays. Grace
  notes take their time from the start of the main note, which plays the rest, so the bar keeps
  its length. A slashed group (acciaccatura) is crushed in: a 32nd note each, but at most half the
  main note in all. An unslashed group (appoggiatura) leans on the beat: its written lengths when
  the file gives every one and they are shorter than the main note, else half the main note (two
  thirds of a dotted one), shared evenly.
- `writtenPitch(letter, alter, octave)`: a written pitch, like F♯4, as its MIDI key and its
  spelling (`fa#`, octave 4). B♯3 sounds as middle C but keeps its octave 3. A quarter tone
  keeps an `offset`, like 0.5, which `music.transpose` plays; the song's key spells a triple sharp.
- `volumeOf(mark)`: the volume a dynamics mark plays at: ppp 10, pp 20, p 30, mp 40, mf 50 (music's
  starting volume), f 65, ff 80, fff 95; undefined for any other word (`dynamic-volumes.ts`). Each
  sits where the score plugin writes that mark, so an exported song reads back with its marks.

## Messages it sends

None.
