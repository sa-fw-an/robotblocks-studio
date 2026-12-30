# status plugin

The Status tool: a live table with a row for each running turtle (thread) and a column for each
value the blocks inside the status block pick.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `status` (Start, trigger `tool`): a click opens the Status tool |

With logic and music on, the palette gives the block ready-made, with five `print` blocks inside: the
current pitch, the beat count, the bar count, the whole notes played and the tempo. Without them, the
block comes empty.

## The tool

- **Play**, first in the bar, plays the project as the app's Play does. The status line says
  whether values are following a run.
- It reads `api.engine.listThreads()` four times a second on a page timer. Each row shows the
  thread's name, or "turtle 2" without one, its run time in seconds, and its fields. Stopped, it says nothing is running.
- The blocks inside the status block pick the columns: each `logic.print` there adds a
  column for the value block plugged into it. A `logic.get` shows that variable; `turtle.x`,
  `turtle.y` and `turtle.heading` show where the thread's turtle is; `music.current-pitch`,
  `music.whole-notes-played`, `music.current-meter`, `music.beat-count`, `music.bar-count`,
  `music.tempo` and `music.key` show music's fields. A value block shows the status field of its own
  full name, so any plugin can add one by naming a field after its block.
  Changes to these blocks show at once, even while the tool is open.
- With none picked, the columns are every field any running thread shows, like `music.tempo`,
  but `music.sounding`, which only the Harmony row reads, and `turtle.penColor`, which the
  Oscilloscope reads.
- Plugins give the fields through `showInStatus` and `statusFields` in their `memory.ts`:
  music gives its own, turtle gives `x`, `y` and `heading`, and logic gives each variable by its
  name key. The Status plugin has words for these fields; any other field shows its short name.
- Values are read by their plain shape: a fraction shows as `1/4`, a pitch as `sol 4`, a value
  not set yet (like the last pitch before the first note) as `–`, anything else as its parts.
  A tempo, meter, key or instrument the thread has not set shows as the project's settings have it.

## The Harmony row

With music on, a Harmony row under the table shows the harmony all threads sound at this moment,
read from music's `sounding` field: each pitch, as its nearest semitone, is one voice.

- **Chord:** three or more pitch classes that make a major, minor, diminished or augmented triad,
  or a dominant, major, minor, half-diminished or diminished seventh chord, in any inversion and
  with any doubling. It shows as its root's name, like `G7`, or `C/E` with E in the bass. The root
  is spelled in the key of the numeral, on the letter of its scale step, so B♭ D F in C major is
  B♭; the bass on its chord note's letter (`chord-letters.ts`). Music's `music.words` then shows
  each in the person's pitch-names setting: `B♭` with letters, `ti♭` with solfège. When more
  than one pitch could be the root, the bass is tried first, so C E G A is `Am7/C`. A diminished
  seventh sounds the same on any of its notes, so it takes its root on the key's leading note when
  it has it: D F A♭ B in C minor is `vii°65`.
- **Roman numeral:** in the first thread's key (from `set-key`), else the key settings. A mode
  with a minor third and no major third is a minor key. Small numerals for minor and diminished
  chords; `°`, `+`, `ø` and `maj` marks; figures `6` and `64` for triads, `7`, `65`, `43` and `42`
  for seventh chords. A root outside the scale (natural minor in a minor key) gets a `♭` or `♯`,
  like `♭VI` in C major. In minor the diminished chord on the leading note is plain `vii°`.
- **Consonant or dissonant:** consonant when every interval above the bass is a unison, third,
  fifth, sixth or octave, and every interval between upper voices is one of those or a fourth.
  The augmented triad is dissonant, though its semitones sound like a minor sixth.
- **Warnings**, from the chord before to the chord now. A voice is one pitch of one thread. The
  chord before is the one just before the latest note started: music lists, with each note, the
  pitches its thread sounded right before it, so the row compares two chords that follow each
  other, however short.
  Parallel fifths or octaves: two voices move the same way from a perfect fifth or octave
  (compound and unison included) to the same one. Hidden fifths or octaves: the outer voices move
  the same way into a fifth or octave they did not form before, and the top voice leaps.
- **Intervals:** a small table under the line lists the interval from the lowest note to each other
  note, with its size in semitones (`intervals.ts`). It is named by letters as well as size: C to
  G♯ in a C augmented triad is an augmented 5th, C to A♭ a minor 6th. A chord's notes are spelled
  as the chord, other notes as the key settings spell them. A size whose letters have no usual
  name gets the name of its size, and 6 semitones is then a tritone.
- The row reads four times a second, so a chord shorter than that may not show, though the
  warnings still compare each chord with the one right before it.

## Needs

- `tools`: the Tool blocks palette, and the `tools` service to read the blocks inside the status block.

## Optional needs

- `logic`: the `print` blocks the palette's Status starts with.
- `music`: the values in those `print` blocks. The Harmony row also reads the key's tonic and mode
  through `music.pitches`, `music.key` and `music.modes`, and names chords in the person's pitch
  names through `music.words`. Without music, the row hides.
- `sound`: the instruments' names. Without it, their full names show.

## Services it gives

None.

## Messages it sends

None.
