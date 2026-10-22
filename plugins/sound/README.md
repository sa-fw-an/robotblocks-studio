# sound plugin

Plays sounds at exact times, using Tone.js. It hands the audio clock to the engine, so the sound card's own time becomes the master clock.

## Needs

Nothing.

## What it adds

- The `sound.instrument` slot type, with a picker: a family on the inner ring, then an instrument. Picking one plays a note on it.
- A status bar piece: "Loading sounds…" when loading takes a while, "Tap to turn on sound" until sound is on, and a hint when the system stops sound (a phone call, sleep).
- No blocks. Music and drums use the service.

## Services it gives

- `sound`: add and list instruments, load them, book notes and hits, set the master volume, and silence everything. Types in `services.ts`.

## Instruments

- v3's instrument names, like `sound.piano` and `sound.flute`, plus the simple synths (`sound.sine`, `sound.square`, `sound.triangle`, `sound.sawtooth`, `sound.am`, `sound.fm`, `sound.duo`) and `sound.electronic-synth`. The list is in `instruments.ts`.
- Every instrument is a Tone.js synth for now. No sample files ship until their licences are agreed.
- Other plugins add their own, like the drums plugin's kit, with `registerInstrument`.
- Synths for sounds with no pitch: `membrane`, `metal`, `noise` (a short burst), and `white-noise`, `pink-noise` and `brown-noise`, which last the whole length of the sound.
- An unknown instrument, or a sample instrument, plays a simple synth instead, and `load` reports it.

## Messages it sends

None yet.

## How it works

- `start` makes the audio output, gives it to the engine as the clock (`api.time.provideClock`), adds the instruments and provides the `sound` service.
- The `prepare` hook waits for any Stop fade to end, then loads every instrument named in the project's `sound.instrument` slots.
- An instrument the scan couldn't see loads when first played. The whole run waits for it (`api.engine.holdRunUntil`), so threads stay in sync.
- Bookings turn run time into clock time (`api.time.toClockTime`). A time already past plays at once. A sound shorter than 10 ms sounds for 10 ms.
- A note may carry vibrato, effects (tremolo, chorus, phaser, distortion), a glide from another pitch and a pan (-100 left to 100 right; a hit may carry a pan too). Each voice gets its own effect nodes, so one thread's effects never change another's.
- At most 32 voices sound at once. One more steals a voice that is already fading out, else the oldest in the same channel, else the oldest overall. A stolen voice fades out over 10 ms.
- The `stopped` run hook fades every sound out in 30 ms.
- Sound starts on a click or key press on the page, and again after the system stops it.
- Only `tone-output.ts`, `tone-synths.ts` and `tone-effects.ts` touch Tone.js. Tests use a recorded fake instead, so they never make real sound.
