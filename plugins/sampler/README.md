# sampler plugin

Turn a sound file into an instrument with the Sampler tool and the `custom-sample` block. Upload a sound, say which pitch it was recorded at, and `set instrument`
plays it at any pitch.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `sampler` (a tool block: a Start with the trigger `tool`) |
| Tone (`music.tone`) | `sample-instrument`, value `custom-sample` |

- `sample-instrument` has the slots `name` (default `sample`), `file` (a sound in the project's
  assets), `pitch` (a note name, C to B with sharps, default C), `octave` (0 to 9, default 4)
  and `cents` (-50 to 50, default 0: plays the sample this many cents higher, as the cents slider sets it).
  It does nothing when it runs: wherever it sits, it makes the instrument `sampler.<name>`, named
  as the `sound.instrument` slot reads typed text (`My Voice` gives `sampler.my-voice`).
- `custom-sample` has the slots `file`, `pitch` and `octave`. Plugged into `set instrument`, it plays that
  sound file as an instrument, with no name needed. With no file it plays a simple synth.
- `sampler` holds the `sample-instrument` block the Sampler tool edits.

## The instrument

- The file's bytes come from `api.assets.read` and get a `blob:` address in the page. The plugin
  adds the instrument to the `sound` service as a pitched sample with one recording at
  `<pitch><octave>`, like `A3`, tuned by its `cents`. A note plays it sped up or slowed down to
  its pitch, as the sound service plays every recording.
- It does this on `program.opened`, on every `program.changed` (only when a sample really changed)
  and in `prepare`, which also loads the files before run time 0.
- Each file keeps its `blob:` address until another project opens or the plugin stops; then every
  address is let go, so the page doesn't keep old sound files.
- A sample with no file, or whose bytes this browser doesn't have, adds no instrument, so it plays
  the sound service's simple synth.
- When blocks are pasted or merged in, a sample whose name is taken gets the first free name, and the
  incoming blocks that play it follow (`incoming.ts`).
- When a sample is typed another name, every block that picks its instrument by name follows in the
  same edit step; the name of another sample becomes the first free one. A text
  block plugged in for the name follows too; a name worked out as the program plays can't, so change
  that yourself.

## The Sampler tool

Opened by clicking a `sampler` block, or from the tools list (then it edits the first
`sampler` block, or offers to add one). It follows the tool recipe: **Play the sound** (the sample at
its own pitch, so as recorded) first, then **Record** and **Stop**. Below are three cards: the
sound (its name, its file with an Upload button, and its waveform), the pitch it was recorded at
with **Play the pitch** (a plain sine tone at that pitch, to tune the sample by ear), and the
tuner. The status line names the instrument, or says what recording is doing. Right after
**Add a sampler block** it says the block is made and that Undo takes it back, until you record.

- Uploading keeps the file with `api.assets.store`, then one edit step adds it to the project's
  assets (if it isn't there yet) and points the `file` slot at it. A file the store refuses
  (over 20 MB, or not a common sound type) shows a message instead.
- Every change is one edit step with `source: 'tool'`. The name is written when typing is done.
- Record and Stop record from the microphone with `sound.mic`. Stop keeps the clip
  in the asset store and makes it the sample's sound in one edit step. Closing the tool while
  it records asks first.
- The waveform is drawn from the sound file: the browser decodes it, and each of 120 bars is as
  tall as the loudest moment in its part (`sample-peaks.ts`).
- The Tuner part has a tuner and a cents slider. It finds the pitch of the sample's sound with the `sound.pitch` service
  and shows it, after the cents, against the sample's note: a needle from 50 cents flat to 50
  cents sharp, and words like "It sounds like A4 (440.0 Hz), +900 cents from C4". The tuner
  reads the sound file itself, so it needs no microphone.
- **Tune with the microphone** listens with `sound.mic` and shows a second needle for what it
  hears now, against the sample's note, like "You sound like A4, +8 cents from A4". Quiet sounds
  are left out. Pressing it again, or closing the tool, lets go of the microphone.
- The cents slider moves the needle while it drags and saves into the `cents` slot once, when it
  stops. Reset puts it back to 0.

## Needs

- `tools`: the Tool blocks palette for the `sampler` block.
- `music`: the Tone palette for `sample-instrument`, and `set instrument`.
- `sound`: plays the samples, records from the microphone (`sound.mic`) and finds a sound's pitch
  (`sound.pitch`).

## Services it gives

None.

## Messages it sends

None.
