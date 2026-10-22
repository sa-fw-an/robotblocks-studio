# drums plugin

Drums and sound effects that play in time with the notes. The first release has a basic kit,
made by Tone.js synths (no sample files ship yet).

## Blocks

| Palette | Blocks |
|---|---|
| Drum | `play-drum`, `set-drum` (Holder), `play-effect` |

- `play-drum` and `play-effect` ask `music` to add the sound to the note being built. Outside a
  note it plays as a 1/4 note (a "belongs inside a note" hint shows).
- `set-drum` makes every pitch inside its mouth play the drum instead, then puts back what was
  there before.

## The kit

Each sound is added to the `sound` service in `start`, by full name, like `drums.kick`.

- Drums: `kick`, `snare`, `tom`, `floor-tom`, `hi-hat`, `ride-bell`, `cow-bell`.
- Sound effects: `clang`, `bubbles`, `raindrop`.

## Slot types

- `drums.drum` holds a kit sound's id as text, like `kick`. Its picker is a wheel of drums, or of
  sound effects when the slot's `pickerOptions` is `{ list: 'effects' }`. Picking one plays it.

## Needs

- `sound`: plays every hit at its exact time.
- `music`: a drum plays for the length of the note it sits in.

## Run hooks

- `prepare`: loads every kit sound typed into a `drums.drum` slot, with `sound.load()`.

## Services it gives

None yet.

## Messages it sends

None.
