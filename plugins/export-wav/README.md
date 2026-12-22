# export-wav plugin

Adds "WAV sound file" to Export…: a real `.wav` file of a whole run, made faster than real time.
The WAV file is written by our own small code: 16-bit PCM, stereo, 44,100 samples a second.

## How it works

- It asks for a headless render of the project. The render's `sound.*` bookings are exactly what
  live play books, so the file sounds the same as live play.
- A muted or soloed-out stack is left out, as in every export: exports follow what you hear.
- It hands those bookings to the sound plugin's `sound.render` service, which plays them into an
  offline audio graph through the same instruments, effects and limiter as live play.
- The sound is made 20 seconds at a time (`sound-pieces.ts`, `render-wav.ts`), so only one piece is
  ever held as raw sound. Each piece runs on until its last notes have rung out, laid over the
  next. A song of more than one piece shows a bar with **Cancel**, heard after the piece being made.
- A 1.5 s tail lets the last notes and effects fade out.
- A project that plays no note or drum makes no file: a warning says there is nothing to save.
- A WAV is cut at 30 minutes on computers and 10 minutes on phones and tablets (a finger as the
  main pointer), because the finished file, about 10 MB a minute, is held until it is saved. A
  `forever` program is cut there too.

## Needs

- `sound`: its `sound.render` service makes the sound.

## Services it gives

None.

## Messages it sends

None.
