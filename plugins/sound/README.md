# sound plugin

Plays sounds at exact times, using Tone.js. It hands the audio clock to the engine, so the sound card's own time becomes the master clock.

Today this is the small "sound check" from Step 1: it books plain tones to prove the timing. It grows into the full sound plugin in Step 3.

## Needs

Nothing.

## Services it gives

- `sound`: books a sound at an exact run time (`play`) and fades everything out (`silence`). Types in `services.ts`.

## Messages it sends

None yet.

## How it works

- `start` makes the audio output, gives it to the engine as the clock (`api.time.provideClock`), and provides the `sound` service.
- `play` turns the run time into clock time (`api.time.toClockTime`). A time already past plays at once.
- At most 32 voices sound at once. One more steals the oldest voice in the same channel, or else the oldest overall.
- The `stopped` run hook fades every sound out in about 30 ms.
- Sound starts on the first click or key press on the page, or when a run asks the clock if it is ready.
- Only `tone-output.ts` touches Tone.js. Tests use a recorded fake instead, so they never make real sound.
