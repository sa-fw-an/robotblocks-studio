# chord-builder plugin

The Chord builder tool: pick a major or minor key, place chords by Roman numeral on the beats of a few
bars, hear the progression, and keep it as blocks. Its block is `chord-builder`.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `chord-builder` (Start, trigger `tool`, slot `bars`): a click opens the Chord builder |

`bars` is how many bars the tool shows, 4 beats each: a whole number from 1 to 16, else 4. The
palette shows the block holding `music.set-key` C major. The key of the first `music.set-key`
inside picks the key the tool starts in: minor when its mode is `minor`, else major. Without one
it starts in the key this browser kept, else C major.

## The tool

- **Key** lists the 15 major and 15 minor keys with at most 7 sharps or flats (`keys.ts`).
  Picking one writes it into the tool block's first `music.set-key`, in one edit step
  (`key-step.ts`), so the block and the tool agree and reopening shows it. With no `set-key`
  inside, only the tool changes.
- The chord buttons are the numerals of the key's mode. Pressing one picks it to place next and
  plays it. Each chord stacks thirds on its step of the scale, so the scale decides its kind
  (`chords.ts`):
  - major: I, ii, iii, IV, V, V7, vi, vii°.
  - minor: i, ii°, III, iv, v, VI and VII from natural minor; V, V7 and vii° from harmonic
    minor, with the raised leading tone, so V is major and leads home to i.
- The grid has a row for each bar and a column for each beat. Pressing a beat places the
  picked chord there and plays it; pressing a beat that holds that chord empties it.
  **Clear** empties every beat.
- Changing the key keeps each chord on its step. Between major and minor a chord keeps its
  numeral when the new mode has it (V, V7, vii°), else takes the one on the same step: IV
  becomes iv, VII becomes vii°.
- **Play** plays each beat in turn, a quarter note at the project's tempo (`music.tempo`); an
  empty beat is silent. Previews use the electronic synth, in equal temperament, with the
  tonic in octave 4 (`chord-sounds.ts`).
- **Make blocks** writes a new stack in one edit step: `set-key` for the key, then a 1/4
  `music.note` for each beat, holding the chord's `music.pitch` blocks, or a `music.rest` for an
  empty beat (`write-blocks.ts`). Pitches are written in letters, each chord note one
  letter per scale step, so they are spelled for the key: F♯ in D major, F𝄪 (`F##`) as the
  leading tone of G♯ minor. Letters sound the same with movable do on or off.
- The key and chords are kept in this browser after each change (`progression.ts`), so closing
  and opening the tool brings them back. They are never kept in the project.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, the tempo, and `music.pitches` for hertz.
- `sound`: plays the previews.

## Services it gives

None.

## Messages it sends

None.
