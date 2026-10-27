# timbre plugin

Design your own instrument, as with v3's Timbre widget (`widgets/timbre.js`). A `timbre` block
holds synth-design blocks; together they make an instrument named after the block, which
`set instrument` plays. The Timbre tool changes those blocks for you while you listen.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `timbre` (a tool block: a Start with the trigger `tool`, slot `name`, default `custom`) |
| Tone (`music.tone`) | `oscillator`, `am-synth`, `fm-synth`, `duo-synth`, `envelope`, `filter`, `partial` |

The synth-design blocks do nothing when they run. They only count inside a `timbre` block, straight
in its mouth (11 §6.1, D49):

- `oscillator` (`type`: sine, square, triangle or sawtooth; `partials`, default 6), `am-synth`
  (`harmonicity`, default 1), `fm-synth` (`modulation`, the modulation index, default 10) and
  `duo-synth` (`rate` 10 and `intensity` 5, its vibrato) choose the synth. If there are several,
  the last one counts. With none, the timbre is a default oscillator.
- `envelope` (`attack` 1, `decay` 50, `sustain` 60, `release` 1, each 0 to 100 as in v3): times
  in hundredths of a second and a sustain level in percent. The sound plugin cuts a release over
  0.5 s to 0.5 s. With none, the defaults count.
- `filter` (`type`: highpass and 7 more; `rolloff`: -12, -24, -48 or -96; `frequency` 392 Hz).
  Each one adds a filter, in order.
- `partial` (`weight`, 0 to 1). Each one weighs the next harmonic, the note itself first.

A slot holding a plugged block reads as its default: designs are read from the project, not run.

## The instrument

- A `timbre` block called `My Bell` makes the instrument `timbre.my-bell`, the name the
  `sound.instrument` slot gives to typed text `timbre.My Bell`.
- The plugin adds each design to the `sound` service as a `designed-synth` source, on
  `program.opened`, on every `program.changed` (only when a design really changed) and in
  `prepare`, which also loads them. So `set instrument` and the instrument picker find them, and a
  headless render records them like any other instrument.

## The Timbre tool

Opened by clicking a `timbre` block, or from Settings › Project › Tools… (then it edits the first
`timbre` block, or offers to add one). It shows the synth (a choice of four, plus that synth's own
settings), the envelope, the filters and the partials, and a Play button that plays sol on the
instrument. Every change is one edit step with `source: 'tool'`, so one undo takes it back.
Sliders change the project once, when the drag or key press ends. A setting whose block is
missing adds the block at the end of the timbre; choosing another synth swaps the synth block
that counts.

## Needs

- `tools`: the Tools palette for the `timbre` block.
- `music`: the Tone palette for the synth-design blocks, and `set instrument`.
- `sound`: plays the designed instruments.

## Services it gives

None.

## Messages it sends

None.
