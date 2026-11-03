# import-song plugin

The one writer every importer shares. An importer, like MIDI Import, reads its own file type into
one plain shape, an imported song, and this plugin turns that song into blocks. So a MIDI file
and, later, an ABC or MusicXML file all become blocks the same way.

## The imported song

The shape is in `services.ts` (`ImportedSong`). Every time is an exact fraction of a whole note
from the start of the song, so a file that writes its notes exactly, like ABC, needs no rounding.

- **Changes:** tempos (quarter notes a minute), meters (beats and beat value) and keys (tonic and
  mode), each at its time.
- **Parts:** each with a name, our instrument name (like `sound.violin`), whether it is drums, and
  its notes. A note has a start, a length, its MIDI key number (60 is middle C), and, when the file
  spells it, its pitch name (like `mi♭ 4`). A drum note has its kit sound, like `snare`.

## How a song becomes blocks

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
- **Tempos** are kept to the hundredth and to 30–1000, as the music plugin keeps them.
- A note with no length is left out.

## Needs

- `music`: `music.key`'s `spellPitch`, to name pitches the file doesn't spell.

## Services it gives

- `import-song` (`ImportSongService` in `services.ts`): `partStacks(song)` gives each part's
  Start stacks, one for each voice, in the parts' order, with how many blocks they are, so a tool
  can warn before a big import. The tool adds them with the `tools` service's `addStacksStep`, as one undo.

## Messages it sends

None.
