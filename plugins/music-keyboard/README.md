# music-keyboard plugin

The Music Keyboard tool: play notes on piano keys, on the computer keys or on a MIDI keyboard,
and record them into note blocks. Rewritten from v3's `widgets/musickeyboard.js`.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `music-keyboard` (Start, trigger `tool`): a click opens the Music Keyboard |

## The tool

- Two octaves of piano keys from C4; **Octave down** and **Octave up** move them (octaves 1 to
  7). The keys scroll sideways on a narrow screen. Keys are named in solfège.
- With the tool focused, v3's computer keys play too: A S D F G H J K L ; for the white keys and
  W E T Y U O P for the black keys between them. They go by the key's place (`event.code`), so
  every keyboard layout plays like a piano.
- **Connect MIDI** shows only where the browser has Web MIDI (not Safari or iPad), and asks for it
  only when pressed. MIDI note 60 is C4. A refusal or no device says "No MIDI keyboard found".
- A press plays a short preview (the electronic synth, equal temperament from A4 = 440 Hz); the
  recording times the whole press. Keys pressed within 100 ms of each other are one chord.
- Lengths are read at the tempo in the box (90 by default) and rounded to the nearest sixteenth
  note, at least one; a gap of a sixteenth or more becomes a rest. The recorded notes show in a
  line, like `sol 4 · 1/8`.
- **Play** plays the recording back at the tempo. **Clear** starts again.
- **Make blocks** writes `music.set-tempo` at the tempo, then a `music.note` for each note, with
  its pitches (in letters) or a `music.rest`, in one edit step: one undo takes it back.
- Not built from v3: the editable note table, adding rows from the blocks inside the tool block,
  hertz and drum keys, and the metronome.

## Needs

- `tools`: the Tools palette and the `tools` service, to write blocks.
- `music`: the blocks it writes.
- `sound`: plays the keys.

## Services it gives

None.

## Messages it sends

None.
