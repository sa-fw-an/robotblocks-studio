# import-abc plugin

Lets Import music (the `import-song` plugin's tool) read ABC files, `.abc`: sheet music written as
plain text, by the ABC 2.1 standard. In its `start` it adds a reader with the `import-song`
service's `addReader`, which adds a file opener too, so the app's Open a file… and a
file dropped on the window open ABC files in Import music. The window and the writing of blocks
are `import-song`'s.

## Blocks

None. Import music's tool block is `import-song`'s.

## How the file is read

The file is read as UTF-8 text, without any library.

- **Tunes** (`abc-text.ts`): each tune starts at an `X:` line and ends at an empty line. Lines
  before the first tune are the file's header, which every tune shares. A file of several tunes,
  a tune book, shows a Tune dropdown, each tune named by its first `T:` title. `%` starts a
  comment, and `%%` lines (directives for other programs) are left out, but for `%%MIDI`.
- **Header** (`abc-header.ts`): `T:` title, `M:` meter (`C` is 4/4, `C|` 2/2, `2+3/8` adds its
  beats, `none` is free time), `L:` unit note length (without it, 1/16 for a meter under 3/4,
  else 1/8), `Q:` tempo (`1/4=120`, `3/8=40`, `"Allegro" 1/4=120`, or the old `120`, which counts
  unit notes), `V:` voices, and `K:` key, which ends the header.
- **Keys** (`abc-key.ts`): a tonic, its `#` or `b`, and a mode by its first three letters, any
  case (`m` alone is minor): major, minor, ionian, dorian, phrygian, lydian, mixolydian, aeolian
  and locrian, each with its own signature (D dorian has no sharps). `none` and `HP` have no
  signature; `Hp`, the bagpipes', has F♯ and C♯. Accidentals after the key, like `K:D =c`, change
  those letters; with `exp` they are the whole signature.
- **Notes** (`abc-scan.ts` reads each line as the things in `abc-tokens.ts`; `abc-voice.ts`): `^` sharp, `_` flat, `=` natural, `^^` and `__`
  double; `^/` and `_/` a quarter tone up and down, and `^3/2` or `_1/4` that many semitones, which
  play as a pitch in `music.transpose`; capitals are octave 4 (C is middle C), small letters octave 5, and each `'` goes up an
  octave and each `,` down. Lengths multiply the unit: `2`, `/2`, `3/2`, `/` (a half) and `//` (a
  quarter). Rests `z` and `x`; `Z4` and `X4` rest for 4 whole bars,
  each a bar of its own, so a jump falls on the same bar in every voice.
- **Accidentals** hold to the bar line for their letter and octave only, as notation does; a
  natural cancels the signature until the bar line. A tie carries its pitch across the bar line to
  the tied note, but not to later notes. Every pitch keeps the file's spelling (B♭ stays ti♭).
- **Broken rhythm:** `A>B` plays A 3/2 long and B 1/2; `>>` 7/4 and 1/4; `>>>` 15/8 and 1/8; `<`
  the other way round.
- **Chords** `[CEG]2` last as long as their first note, times the length after `]`.
- **Grace notes** `{g}` (an appoggiatura) and `{/g}` (slashed, an acciaccatura) play before the
  next note, in its time: they start where it would, and it starts after them and plays the rest,
  so the bar keeps its length. How long they play is the `import-song` service's
  `graceLengths`; ABC leaves grace lengths to the player, so the lengths written inside `{}` are
  left out. They take the key and the bar's accidentals. Grace notes before a rest are left out,
  and a `>` or `<` after the note changes them with it.
- **Ties:** `-` after a note or chord ties it to the next note of its pitch. Inside a chord,
  `[C-E]` ties only C. Import music joins each tie into one held note.
- **Tuplets:** `(3abc` plays three in the time of two. `(p:q:r` plays the next r notes p in the
  time of q. With q left out: 2 in 3, 3 in 2, 4 in 3, 6 in 2, 8 in 3, and 5, 7 or 9 in 3 in a
  compound meter (6/8, 9/8, 12/8), else in 2.
- **A pickup** (`abc-pickup.ts`): when the first voice's first bar ends at a bar line before a bar
  of its meter is full, it becomes a `pickup` change, so bar lines fall where the file has them.
- **Bar lines and repeats:** `|`, `||`, `|]`, `[|`, `|:`, `:|`, `::` (end and start), `::|` (play
  three times), and endings `[1`, `|2`, `:|2`, `[1,3` and `[1-3`. An ending lasts until a repeat
  sign or a double bar line. The `import-song` service's `playOrder` plays the bars in order.
- **Jumps** (`abc-jumps.ts`): the decorations `!segno!` and `!coda!` mark their bar's start, and
  `!D.C.!` (or `!dacapo!`), `!D.S.!`, `!D.C.alfine!`, `!D.C.alcoda!`, `!D.S.alfine!`,
  `!D.S.alcoda!`, `!fine!` and `!dacoda!` (To Coda) act at their bar's end, anywhere in the bar,
  also written the older way, like `+D.C.+`. A jump written after the last bar line is kept in a
  bar of its own. A jump written in one voice is given to every voice, bar by bar, so all jump
  together. `playOrder` plays them: after the jump, repeats play once, with their last ending.
  ABC writes the coda sign at both places, so the first of two `!coda!` is where play goes on to
  the second, unless the tune writes `!dacoda!`.
- **Staccato, accents, dynamics and hairpins** (`abc-decorations.ts`): `.` before a note or chord
  makes it staccato, and `!accent!` (or `!>!`, `!emphasis!`) accented; a rest after either ends
  it, and `.|` is a dotted bar line. A dynamics mark `!ppp!`, `!pp!`, `!p!`, `!mp!`, `!mf!`, `!f!`,
  `!ff!` or `!fff!` (or `+p+`, the older way) gives the volume the `import-song` service's
  `volumeOf` says to every note of its voice after it, until the next mark. `!crescendo(!` or
  `!<(!` puts the voice's notes under a crescendo hairpin until `!crescendo)!` or `!<)!`, written
  after its last note; `!diminuendo(!` or `!>(!` to `!diminuendo)!` or `!>)!` a decrescendo. Notes
  before the first mark play at music's starting volume. Import music plays them in `set-volume`,
  `crescendo`, `decrescendo`, `accent` and `staccato` blocks.
- **Voices** (`abc-body.ts`): each `V:` voice is a part, named by its `name=` or `nm=`, switched to
  by a `V:` line or an inline `[V:1]`. Music before any `V:` is the header's first voice. `&`
  starts more music from the start of the bar, in the same part; Import music gives it a voice of
  its own.
- **Fields in the music**, on their own line or inline like `[K:D]`, `[M:3/4]`, `[L:1/16]` and
  `[Q:1/4=60]`, change the key, meter, unit and tempo from their place on. Tempo, meter and key
  changes from every voice hold for the whole song.
- **Octave clefs:** a voice or key with `clef=treble-8` or `clef=bass-8` (`clef=` may be left out) sounds each note an
  octave lower than written, and `+8` an octave higher, until a key field names another clef.
- **Drums:** a voice or key with `clef=perc` (or `perc`) is a drum part. Each note is a kit sound
  by its place on the staff, by the standard drum key the sheet music exporters write (F4 kick,
  C5 snare, G5 hi-hat …). ABC has no note heads, so each place reads as its first sound in the
  key: C5 is the snare, not the clap, and E5 the cow bell, not the high tom. A voice with
  `stafflines=1`, a percussion line, doesn't read the pedal hi-hat, low tom or high tom places.
- **Instruments** (`abc-midi.ts`): `%%MIDI program 40` (or `%%MIDI program 2 40`, its channel
  first) gives a voice its General MIDI program, 0 to 127 as abc2midi counts, played as our nearest
  instrument by the `import-song` service's `instrumentOf`. In the header, a `%%MIDI` line after a
  `V:` field is that voice's, and one before any `V:` (or in the file's header) is every voice's;
  in the music it is the voice being written's. A part plays one instrument, so a program after the
  voice's first note is left out. A voice with no program plays the piano (program 0).
- **Drum channel:** `%%MIDI channel 10` makes the voice a drum part, as General MIDI plays channel 10. There each pitch is a General MIDI drum key, as abc2midi plays it, played as our nearest kit
  sound by `drumOf`: `^F,,` (key 42) is the hi-hat, `D,,` (38) the snare.

## Left out

Decorations other than those above (like `!trill!`, `!sfz!`, `~` and the letters H to W, so `L`
is no accent), annotations and
chord names `"…"` (so jumps written as words, like `"D.C."`, are left out too), slurs, lyrics
`w:` and `W:`, other fields and `%%` directives, `P:` parts played in
an order (the music plays as written), the multi-bar overlay `(&…&)`, `transpose=` and `octave=`.

## Problems it says

A file with no `X:` line holds no tune. A tune whose repeats would play too long (more than
20000 bars) is a broken file. Anything else it can't read, it reads past.

## Needs

- `import-song`: the reader is added to its window; and its `playOrder`, `writtenPitch`,
  `drumOnStaff`, `drumOf`, `instrumentOf`, `graceLengths` and `volumeOf`.

## Services it gives

None.

## Messages it sends

None.
