# timbre plugin

Design your own instrument. A `timbre` block
holds synth-design blocks; together they make an instrument named after the block, which
`set instrument` plays. The Timbre tool changes those blocks for you while you listen.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `timbre` (a tool block: a Start with the trigger `tool`, slot `name`, default `custom`) |
| Tone (`music.tone`) | `oscillator`, `am-synth`, `fm-synth`, `duo-synth`, `envelope`, `filter`, `partial`, `weighted-partials` |

The synth-design blocks count inside a `timbre` block, straight in its mouth, and do nothing when they
run, except a `partial` inside `weighted-partials`:

- `oscillator` (`type`: sine, square, triangle or sawtooth; `partials`, default 6), `am-synth`
  (`harmonicity`, default 1), `fm-synth` (`modulation`, the modulation index, default 10, and
  `harmonicity`, default 1) and
  `duo-synth` (`rate` 10 and `intensity` 5, its vibrato) choose the synth. If there are several,
  the last one counts. With none, the timbre is a default oscillator.
  The FM defaults are the ready-made `sound.fm`'s own numbers. An FM synth saved before it had a
  harmonicity slot always sounded with 3, so the upgrade to version 2 gives it 3 (`upgrades.ts`).
- `envelope` (`attack` 1, `decay` 50, `sustain` 60, `release` 1, each 0 to 100): times
  in hundredths of a second and a sustain level in percent. With none, the defaults
  count.
- `filter` (`type`: highpass and 7 more; `rolloff`: -12, -24, -48 or -96; `frequency` 392 Hz).
  Each one adds a filter, in order. `highshelf`, `lowshelf` and `peaking` make the sound above, below or
  around the frequency 12 decibels louder; the others take sound away or, for `allpass`, only shift it.
- `partial` (`weight`, 0 to 1). Each one weighs the next harmonic, the note itself first.
- Music's effect blocks count here too: `tremolo`, `chorus`, `phaser` and `distortion`
  each add their effect to every note of the instrument, in order, and the last `vibrato` gives it
  a vibrato. A vibrato rate of 1/16 wobbles 16 times a second, not in time
  with the tempo. The blocks inside an effect block's own mouth don't count.

`weighted-partials` is a Holder for notes, not a design: the `partial` blocks in it say how loud each
harmonic is in the notes after them, on any synth, a timbre's too. A recorded instrument keeps its own
harmonics. Outside it the notes sound as before. It works through the `music` service's
`playWithPartials` and `addPartial`.

A slot may hold a plugged block, like `divide`. The plugin works it out in a silent run of its own,
apart from the program: after each change, and once more at Play (`plugged-values.ts`). An export
uses what they last gave. So a
variable that only the program sets gives nothing there, and the slot reads as its default, as it
does with the `logic` plugin off. So does an empty slot. The default is the block's own, for music's
effect blocks too. A value outside the slot's limits is kept to them.

## The instrument

- A `timbre` block called `My Bell` makes the instrument `timbre.my-bell`, the name the
  `sound.instrument` slot gives to typed text `timbre.My Bell`.
- The plugin adds each design to the `sound` service as a `designed-synth` source, on
  `program.opened`, on every `program.changed` (only when a design really changed) and in
  `prepare`, which also loads them. So `set instrument` and the instrument picker find them, and a
  headless render records them like any other instrument.
- When blocks are pasted or merged in, a timbre whose instrument the project already makes gets the
  first free name, and the incoming blocks that play it follow (`incoming.ts`).
- When a timbre is typed another name, every block that picks its instrument by name follows in the
  same edit step; the name of another timbre becomes the first free one. A text
  block plugged in for the name follows too; a name worked out as the program plays can't, so change
  that yourself. Play warns about an
  instrument no timbre makes.

## The Timbre tool

Opened by clicking a `timbre` block, or from the tools list (then it edits the first
`timbre` block, or offers to add one). It follows the tool recipe: **Play** on
top, the parts in two columns that become one in a narrow window, and a status line that names
the instrument to use with `set instrument`. Right after **Add a timbre block** it says the block
is made and that Undo takes it back, until the next change. The parts are the synth (four chips, plus that
synth's own settings), the envelope (with a small drawing of its shape), the effects, the
filters and the partials. Every change is one edit step with `source: 'tool'`, so one undo takes it back.
A setting whose slot holds a
plugged block shows its value and can't be moved. Sliders change the project once, when the drag or key press ends. A setting whose block is
missing adds the block at the end of the timbre; choosing another synth swaps the synth block
that counts.

**Play** plays the notes inside the block, all on its own instrument, then turns into **Stop** until they
end. A silent run finds them (`preview-steps.ts`), so a repeat, a chord or an action counts as it does in a
program, at the project's tempo and for a minute at most. With no notes inside, or with the `logic`
plugin off, it plays one sol. A new timbre block, from the palette or from **Add a timbre block**, comes
with sol, mi and a longer sol (`starting-notes.ts`). Notes don't change the design.

The Effects part offers tremolo, vibrato, chorus, phaser and distortion as chips. Picking one the timbre
doesn't have adds its block, with these starting numbers (tremolo 10 and 50, vibrato 5 and 1/16, chorus 2, 4 and 70, phaser 5, 3 and 100,
distortion 40). Its sliders then change that block, and each change plays one sol, G4.
Remove takes the block out.

## Needs

- `tools`: the Tool blocks palette for the `timbre` block.
- `music`: the Tone palette for the synth-design blocks, and `set instrument`.
- `sound`: plays the designed instruments.
- `logic` (optional): works out the blocks plugged into a design's slots, and runs the notes inside for **Play**.

## Services it gives

None.

## Messages it sends

None.
