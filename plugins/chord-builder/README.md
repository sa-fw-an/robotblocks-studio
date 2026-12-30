# chord-builder plugin

The Chord builder tool: pick a key in one of seven modes, place chords by Roman numeral on the beats of a few
bars, hear the progression, and keep it as blocks. Its block is `chord-builder`.

## Blocks

| Palette               | Blocks                                                                                |
| --------------------- | ------------------------------------------------------------------------------------- |
| Tools (`tools.tools`) | `chord-builder` (Start, trigger `tool`, slot `bars`): a click opens the Chord builder |

`bars` is how many bars the tool shows: a whole number from 1 to 16, else 4. The
palette shows the block holding `music.set-key` C major. The key of the first `music.set-key`
inside picks the key the tool starts in, in its mode when the tool has it (`aeolian` opens as
minor), else major. Without one
it starts in the key kept for that tool block, else C major.

## The tool

- **Key** lists the keys of seven modes: major, minor, dorian, phrygian, lydian, mixolydian and
  locrian, each on every tonic with at most 7 sharps or flats that `set-key` can name: 15 major
  and 15 minor keys, but no E♯ phrygian, F♭ lydian, or B♯ or E♯ locrian (`keys.ts`).
  Picking one writes it into the tool block's first `music.set-key`, in one edit step
  (`key-step.ts`), so the block and the tool agree and reopening shows it. With no `set-key`
  inside, only the tool changes.
- The chord chips are the numerals of the key's mode. Pressing one picks it to place next and
  plays it. Each chord stacks thirds on its step of the scale, so the scale decides its kind
  (`chords.ts`):
  - major: I, ii, iii, IV, V, V7, vi, vii°.
  - minor: i, ii°, III, iv, v, VI and VII from natural minor; V, V7 and vii° from harmonic
    minor, with the raised leading tone, so V is major and leads home to i.
  - dorian: i, ii, III, IV, v, vi°, VII.
  - phrygian: i, II, III, iv, v°, VI, vii.
  - lydian: I, II, iii, iv°, V, vi, vii.
  - mixolydian: I, ii, iii°, IV, v, vi, VII.
  - locrian: i°, II, iii, iv, V, VI, vii.
- **Famous progressions** fills the beats from the first with a well-known progression, one
  chord a beat, and empties the rest: pop (I–V–vi–IV), jazz (ii–V–I), 1950s (I–vi–IV–V), blues
  cadence (I–IV–I–V), canon (I–V–vi–iii–IV–I–IV–V) and modal cadence (i–IV–i)
  (`famous-progressions.ts`). Each chord takes its step in the key's mode, so ii–V–I is ii°–V–i
  in minor. Chords past the last beat are
  kept as below.
- **Beats in a bar** is a row of chips that picks 2, 3, 4 or 6 beats a bar, 4 to start with. A change keeps the bars
  and the chords in order.
- **Chords that no longer fit**, after fewer beats a bar, a smaller `bars` or a long famous progression,
  are kept in the project and come back when there is room. The status line says how many. Play and
  Make blocks leave them out; **Clear** deletes them too.
- The grid has a row for each bar and a column for each beat. Pressing a beat places the
  picked chord there and plays it; pressing a beat that holds that chord empties it.
  **Clear**, in the ⋯ menu, empties every beat. The grid is one Tab stop; the **arrow keys** move between
  beats (mirrored in right to left), and **Home** and **End** go to the first and last beat of the bar.
- Changing the key keeps each chord on its step. A chord keeps its numeral when the new mode has
  it (V, V7, vii° between major and minor), else takes the one on the same step, with as many
  notes when there is one: IV becomes iv, VII becomes vii°, V7 in dorian becomes v.
- **Play** plays each beat in turn, a quarter note at the project's tempo (`music.tempo`); an
  empty beat is silent. Previews use the electronic synth, in equal temperament, with the
  tonic in octave 4 (`chord-sounds.ts`).
- **Make blocks** writes a new stack in one edit step and shows it: `set-key` for the key, `set-meter` with
  the beats a bar of 1/4 notes, then a 1/4 `music.note` for each beat, holding the chord's
  `music.pitch` blocks, or a `music.rest` for an empty beat (`write-blocks.ts`). Pitches are written in letters, each chord note one
  letter per scale step, so they are spelled for the key: F♯ in D major, F𝄪 (`F##`) as the
  leading tone of G♯ minor. Letters sound the same with movable do on or off.
  While those blocks are still there, the button is **Update blocks** and writes over them in place.
- The window follows the tool recipe: **Play** is the main action, first, then **Make blocks**;
  the grid of beats fills the window, its beats growing with it, and a beat holding a chord
  takes the pitch blocks' colour. The status line says the key and how many beats hold a chord,
  or which beat is playing. In the tools list it is under Make music, in the pitch blocks'
  colour.
- The key, the beats a bar and the chords are kept in the project for the tool block after each
  change (`toolWindow.saveWork`, `progression.ts`), so closing the tool and opening it again from
  the same tool block brings them back. Opening the tool is no change, so it keeps nothing.

## Needs

- `tools`: the Tool blocks palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, the tempo, and `music.pitches` for hertz.
- `sound`: plays the previews; Play books the beats in time with `playPreview`.

## Services it gives

None.

## Messages it sends

None.
