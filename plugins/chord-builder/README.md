# chord-builder plugin

The Chord builder tool: pick a major key, place chords by Roman numeral on the beats of a few
bars, hear the progression, and keep it as blocks. Its block is `chord-builder`.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `chord-builder` (Start, trigger `tool`, slot `bars`): a click opens the Chord builder |

`bars` is how many bars the tool shows, 4 beats each: a whole number from 1 to 16, else 4. The
palette shows the block holding `music.set-key` C major. The key of the first `music.set-key`
inside picks the key the tool starts in (its mode is not read: the tool works in major keys).
Without one it starts in the key this browser kept, else C.

## The tool

- **Key** lists 14 major keys, C to B, with both names where two are in use: C♯ and D♭, F♯ and G♭.
- The chord buttons are I, ii, iii, IV, V, V7, vi and vii°. Pressing one picks it to place
  next and plays it. Each chord stacks thirds on its step of the major scale, so the scale
  decides its kind: I, IV and V major; ii, iii and vi minor; vii° diminished; V7 a dominant
  seventh (`chords.ts`).
- The grid has a row for each bar and a column for each beat. Pressing a beat places the
  picked chord there and plays it; pressing a beat that holds that chord empties it.
  **Clear** empties every beat.
- Changing the key keeps the chords: a numeral is the same step in any key.
- **Play** plays each beat in turn, a quarter note at the project's tempo (`music.tempo`); an
  empty beat is silent. Previews use the electronic synth, in equal temperament, with the
  tonic in octave 4 (`chord-sounds.ts`).
- **Make blocks** writes a new stack in one edit step: `set-key` for the key, then a 1/4
  `music.note` for each beat, holding the chord's `music.pitch` blocks, or a `music.rest` for an
  empty beat (`write-blocks.ts`). Pitches are spelled for the key through music's `music.key`
  service, like F♯ in D major. The stack sets its key first, so it plays the same with movable
  do on or off.
- The key and chords are kept in this browser after each change (`progression.ts`), so closing
  and opening the tool brings them back. They are never kept in the project.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, the tempo, `music.pitches` for hertz, and `music.key` to spell pitches.
- `sound`: plays the previews.

## Services it gives

None.

## Messages it sends

None.
