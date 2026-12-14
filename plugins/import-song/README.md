# import-song plugin

Import Music: a music file becomes blocks that play the same music, one Start stack for each
part, added in one edit step, so one undo takes them all back. This plugin owns the one window
and the one writer. Each file type is read by its own plugin (a **reader**): `import-midi` reads
MIDI files. A reader turns its file into one plain shape, an imported song, so every file type
becomes blocks the same way.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `import-music` (Start, trigger `tool`): a click opens Import Music |

The tool reads nothing from the block's mouth. Settings › Tools… opens it too.

## The tool

- **Open from the app:** a music file chosen with the app's Open a file… or dropped on the window
  opens Import Music with the file already read and its parts listed, as if chosen here. If the
  window is open, the new file replaces what it showed.
- **Choose a music file** opens the browser's file picker, which offers every file ending a reader
  reads. The ending chooses the reader, so `song.MID` is read as MIDI. The file is read at once,
  and its parts are listed in a table: a box to choose each, its name (or "Part 2"), its instrument
  (or Drums), and how many notes and blocks it makes. Every part starts chosen.
- **A file of several tunes**, like an ABC tune book, shows a Tune dropdown, named by each tune's
  title (or "Tune 2"). The table lists the chosen tune's parts.
- **Add to project** adds the chosen parts as Start stacks, side by side, in one edit step.
- **Big files:** when the chosen parts make more than 3000 blocks, a warning gives the count, so
  you can choose fewer parts first. Adding is still allowed.
- **A file that can't be read** is said kindly: an ending no reader reads, a file the browser
  can't read, a song with no notes, or the reader's own problem, in the reader's own words.
  Nothing is added.

## Readers

A reader plugin needs `import-song` and, in its `start`, calls `addReader` with the file endings
it reads, its `read(bytes)`, and its own `api`, so its problems are said in its own words. `read`
gives the file's songs, each with a title, or the text key of a problem. It must never throw: the
file is the user's own, so anything in it may be wrong.

`addReader` also adds a file opener for those endings with the reader plugin's `api.files`, so
the app's Open a file… and a dropped file open them in Import Music. It is the reader plugin's
opener, so its problems are the reader's own text keys, and it goes when the reader plugin stops.
The file opener reads the file, keeps its songs for the window (`opened-songs.ts`), opens the
window, and says it handled the file.

## The imported song

The shape is in `services.ts` (`ImportedSong`). Every time is an exact fraction of a whole note
from the start of the song, so a file that writes its notes exactly, like ABC, needs no rounding.

- **Changes:** tempos (quarter notes a minute), meters (beats and beat value) and keys (tonic and
  mode), each at its time.
- **Parts:** each with a name, our instrument name (like `sound.violin`), whether it is drums, and
  its notes. A note has a start, a length, its MIDI key number (60 is middle C), and, when the file
  spells it, its pitch name (like `mi♭ 4`). A drum note has its kit sound, like `snare`. A note
  the file ties into the next one says so (`isTiedToNext`). A note may be staccato, accented, under
  a hairpin (`crescendo` or `decrescendo`), and have a volume, 0 to 100, from dynamics marks.

## How a song becomes blocks

- **Ties first:** a tied note and the note of its key that starts as it ends become one long note,
  before anything else, so a tie across a bar line or a repeat is held once, and only the tied
  pitch of a chord is joined; it is staccato when any note joined is. A tie into no note is dropped.
- **One Start stack for each voice of each part**, so all play together at Play. Most parts have
  one voice. The first voice's stack is named after the part, the next ones "Piano 2", "Piano 3".
  Every voice starts at the start of the song, with every tempo, meter and key change at its time,
  so the voices stay together.
- **The start:** the changes at time 0 come first (`set-tempo`, `set-meter`, `set-key`), then
  `set-instrument` holding the notes. A drum part has no instrument and no key.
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
  music's own), `music.accent`, then `music.staccato`. A piece plays as the notes that start in it:
  staccato or accented when one is (a chord marks it on one note), with the newest one's volume and
  hairpin. A piece with a note held into it or on out of it is never staccato. A rest, and a piece
  a tie holds a note into, play like the piece before, so a held note is never struck again.
- **Tempos** are kept to the hundredth and to 30–1000, as the music plugin keeps them.
- A note with no length is left out.

## Needs

- `tools`: the Tools palette, and `addStacksStep` to add every part in one edit step.
- `music`: `music.key`'s `spellPitch`, to name pitches the file doesn't spell; and its blocks.
- `drums`, `logic`: the blocks the stacks are made of.
- `sound`: the instrument names shown in the table (`sound.names`).

## Services it gives

- `import-song` (`ImportSongService` in `services.ts`), for readers: `addReader` and
  `listReaders`; `instrumentOf(program)`, our nearest instrument for each General MIDI program
  (0 to 127), like the harmonium for an organ and the koto for a harp, so every program the MIDI
  exporter writes comes back as the instrument it came from; and `drumOf(key)`, the nearest kit
  sound for each General MIDI drum key, like `snare` for 38 and `hard-snare` for 40 (a key with no
  kit sound plays the kick). Both tables are in `general-midi.ts`.
  - A key reads as the drum General MIDI names for it, like 47 as the mid tom. So sounds the MIDI
    exporter writes with another's key come back as it: the heavy kick as the bass drum (35), the
    soft snare and snare roll as the snare (38), the closed hi-hat as the hi-hat (42), the high
    cow bell as the cow bell (56), the cup drum as the mid tom (47), the darbuka as the high tom
    (50), and the tom as the floor tom (41).
- `drumOnStaff(step, octave, head, isOneLineStaff)`: the kit sound at a place on a drum staff, by the standard drum
  key the sheet music exporters write (pedal hi-hat D4 with a cross, kick F4, low tom B4, snare
  C5, clap C5 with a cross, high tom E5, cow bell E5 with a triangle, hi-hat G5 with a cross …).
  An empty head, or one the key doesn't use there, reads as the first sound there; an unused place
  plays the kick.
  - Sounds written at the same place with the same head come back as one: the heavy kick as the
    kick, the hard snare, soft snare and snare roll as the snare, the mid tom as the tom, the high
    cow bell as the cow bell, and the closed and open hi-hats as the hi-hat. A one-line staff
    skips the pedal hi-hat, low tom and high tom places, so its sounds on B4 come back as the kick.
- `playOrder(bars)`: the bars in played order, for files with repeats. A repeat goes back to the
  last forward repeat sign, or to just after the last repeat or last ending. Each ending (volta)
  plays only on its own passes; with endings, the repeat plays as many times as the largest
  ending number. A repeat marked to play more than 16 times plays 16 times.
  - **Jumps:** a bar may hold jump marks. D.C. (da capo) at a bar's end goes back to the start,
    and D.S. (dal segno) to the nearest segno sign before it (or the start when there is none),
    each once, after the bar's own repeat is done. After a jump back, Fine at a bar's end ends the
    piece, and To Coda goes on to the next coda sign. A file with no To Coda may draw the coda
    sign at both places, so then the first of two coda signs acts as To Coda. A plain D.C. with a
    Fine in the music plays al Fine, and with a To Coda al Coda, as musicians read it.
  - **Repeats after a jump** play once, as the standard rule is: only the last ending plays, unless
    the bar that ends the repeat says it is played again after the jump (`isRepeatedAfterJump`).
  - **Too long:** bars that would play more than 20000 bars, which only a broken file makes (like
    a D.C. in every bar), give no order, so the reader says the file plays too long.
- `graceLengths(mainLength, group)`: how long each grace note before a main note plays. Grace
  notes take their time from the start of the main note, which plays the rest, so the bar keeps
  its length. A slashed group (acciaccatura) is crushed in: a 32nd note each, but at most half the
  main note in all. An unslashed group (appoggiatura) leans on the beat: its written lengths when
  the file gives every one and they are shorter than the main note, else half the main note (two
  thirds of a dotted one), shared evenly.
- `writtenPitch(letter, alter, octave)`: a written pitch, like F♯4, as its MIDI key and its
  spelling (`fa#`, octave 4). B♯3 sounds as middle C but keeps its octave 3. A quarter tone or a
  triple sharp sounds at the nearest key, spelled by the song's key.
- `volumeOf(mark)`: the volume a dynamics mark plays at: ppp 10, pp 20, p 30, mp 40, mf 50 (music's
  starting volume), f 65, ff 80, fff 95; undefined for any other word (`dynamic-volumes.ts`). Each
  sits where the score plugin writes that mark, so an exported song reads back with its marks.

## Messages it sends

None.
