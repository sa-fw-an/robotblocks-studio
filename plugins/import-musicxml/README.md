# import-musicxml plugin

Lets Import music (the `import-song` plugin's tool) read MusicXML files, the sheet music files
notation programs like MuseScore write: `.musicxml`, `.xml`, and compressed `.mxl`. In its
`start` it adds a reader with the `import-song` service's `addReader`, which adds a file opener
too, so the app's Open a file… and a file dropped on the window open MusicXML files in
Import music. The window and the writing of blocks are `import-song`'s.

## Blocks

None. Import music's tool block is `import-song`'s.

## How the file is read

- **The file** (`score-file.ts`): a `.mxl` file is a zip, opened with fflate; its
  `META-INF/container.xml` names the score inside (its first rootfile). The text is UTF-8, or
  UTF-16 when it starts with a byte order mark. The browser's `DOMParser` reads the XML; no file
  is fetched, so a DOCTYPE's address is never followed.
- **The score** (`score-parts.ts`): `score-partwise`, and `score-timewise`, whose measures hold a
  piece of each part, are read the same way. Each `score-part` of the part list is a part, named
  by its `part-name`. A `<part>` with no id is the one at its place in the
  list. The title is the work title, else the movement title.
- **Instruments:** a part's first `midi-instrument` gives its General MIDI program (counted from 1
  in MusicXML), played as our nearest instrument by the `import-song` service's `instrumentOf`.
  A part with none plays the piano.
- **Notes** (`note-reading.ts`): each note lasts its `duration` in divisions (`divisions` a quarter
  note), so tuplets (`time-modification`) are exact. A `<chord/>` note starts with the note before
  it. `<backup>` goes back and `<forward>` goes on, so several voices of a part, or the two staves
  of a piano, are read into one part; Import music gives each voice its own stack where needed.
  Rests take time; a cue note takes time but plays nothing.
- **Grace notes** (`<grace/>`) play before the next note, in its time: they start where it would,
  and it starts after them and plays the rest, so the measure keeps its length. `slash="yes"` is an
  acciaccatura, else an appoggiatura, which plays its written `<type>` (and dots). How long they
  play is the `import-song` service's `graceLengths`. A `<chord/>` grace note sounds with the one
  before it. Grace notes that end a measure, or a voice before a backup, play at the end of the
  note before them, in its time, as MuseScore reads them. Grace notes before a rest or a forward,
  and after a rest at the end, are left out, and so are `steal-time` and `make-time`.
- **Staccato, accents, dynamics and hairpins** (`note-marks.ts`): a note whose `<articulations>`
  hold `<staccato/>` is staccato, and one with `<accent/>` accented. A dynamics mark (ppp, pp, p,
  mp, mf, f, ff or fff), in a `<direction>` or in a note's `<notations>`, gives the volume the
  `import-song` service's `volumeOf` says to every note of the part that starts at or after its
  time, until the next mark in time, so a mark in a second voice after a `<backup>` counts from
  where it sits. A `<wedge>` (crescendo or diminuendo) puts the notes that start from it until its
  stop under a crescendo or decrescendo hairpin, the same way. A direction's `<offset>` moves its
  time; a mark on a note counts from that note's start. Notes before the first mark play at
  music's starting volume. Import music plays them in `set-volume`, `crescendo`, `decrescendo`,
  `accent` and `staccato` blocks.
- **Lyrics** (`note-lyrics.ts`): each verse's `<text>` becomes a line of the note's words, in the
  order of their numbers. A syllable that begins or goes on with a word ends with `-`, an elision
  joins two syllables with `‿`, and a verse silent under a later one is `...`. Bars played again by
  a repeat keep every verse.
- **Pitches** keep their spelling, from `step`, `alter` and `octave`. A quarter-tone `alter`, like
  0.5, plays as its written pitch in a `music.transpose` block.
- **Ties:** `<tie type="start"/>` on a note ties it to the next note of its pitch, so one pitch of
  a chord can be tied alone. A file that writes only `<tied>` is read the same way.
- **Transposing instruments:** a `<transpose>` (`diatonic` letters and `chromatic` semitones, and
  `octave-change`) turns each written pitch into the pitch it sounds, spelled by the interval: a
  B♭ clarinet's written D4 sounds C4, its F♯4 E4. Its key is read as it sounds too. Without
  `diatonic`, the letters are the nearest to the semitones.
- **Tempo, meter and key** (`part-reading.ts`): `<sound tempo>` gives the tempo; a metronome mark
  (`beat-unit`, its dots, `per-minute`) gives it when there is no `<sound>`. A score with no tempo
  plays at 120 quarter notes a minute. `<time>` gives the meter (`3+2` beats add up, and so do
  several pairs, like 3/8 + 3/4, in the shortest beat; `senza-misura` is left out). `<key>` gives
  the key by its `fifths` and `mode` (major, minor, ionian, dorian, phrygian, lydian, mixolydian,
  aeolian, locrian; any other is major); a key of a lower staff alone is left out. Every part's
  changes hold for the whole song; a drum part has no key.
- **Measures:** in each measure, every part lasts as long as its longest part, so a part with an
  empty measure keeps in time with the others.
- **A pickup** (`pickup.ts`): a first measure marked `implicit="yes"` (not counted) that is
  shorter than the bar its time signature says becomes a `pickup` change, so bar lines fall where
  the file has them. With no time signature it is no pickup.
- **Repeats** (`bar-repeats.ts`): forward and backward `<repeat>` bar lines (with `times`), and
  endings (`<ending number="1, 2">`, from start to stop or discontinue; one with no number comes
  after the ending before it), from the first part. The
  `import-song` service's `playOrder` plays the measures in order. A backward repeat with
  `after-jump="yes"` is repeated after a D.C. or D.S. jump too; others play once after it.
- **Jumps** (`measure-jumps.ts`): a `<sound>`, in a `<direction>` or on its own in the measure,
  says how play jumps, as the standard defines: `segno` and `coda` mark the measure's start, and
  `dacapo="yes"`, `dalsegno`, `tocoda` and `fine` act at the measure's end, wherever they sit in
  it. A direction with no such `<sound>` is read by its signs (`<segno/>`, `<coda/>`) and words
  (D.C. or Da Capo, D.S. or Dal Segno, Fine, To Coda); a `<barline>`'s segno and coda signs count
  too. A jump written in any part is given to every part. D.S. goes back to the nearest segno
  before it, whatever its name. `playOrder` plays them.
- **Drums:** a part on MIDI channel 10, with a percussion clef, or with `<unpitched>` notes is a
  drum part. A note's `<instrument>`, or the part's one instrument, names its General MIDI drum key
  (`midi-unpitched`), played as our nearest kit sound by `drumOfKeyAt`: the drum at the note's
  staff place and head when that key is one of its keys (so the tom, key 41, and the splash, key
  55, come back), else `drumOf`. Without one, the drum is read
  from its place on the staff and its `notehead`, by the standard drum key the sheet music
  exporters write (`drumOnStaff`): F4 kick, C5 snare, C5 with a cross the clap, E5 the high tom,
  E5 with a triangle the cow bell, G5 with a cross the hi-hat. A place the key doesn't use plays
  the kick. A staff with one line (`<staff-lines>1</staff-lines>`), a percussion line, skips the
  pedal hi-hat, low tom and high tom places, so its notes on B4 play the kick.

## Left out

Other dynamics marks (like sfz and fp), `<sound dynamics>`, a direction's `<voice>` (a mark
counts for every voice of the part), articulations other than staccato and accent, other
marks, `time-only` (a sound
for some passes only, read as for every pass), and later program changes.

## Problems it says

Not XML (or broken XML), XML that is not MusicXML, a broken `.mxl`, one that holds no score or one whose score unpacks to more than 100 MB,
and a score whose repeats would play too long (more than 20000 measures).

## Needs

- `import-song`: the reader is added to its window; and its `playOrder`, `writtenPitch`,
  `instrumentOf`, `drumOf`, `drumOfKeyAt`, `drumOnStaff`, `graceLengths` and `volumeOf`.

## Services it gives

None.

## Messages it sends

None.
