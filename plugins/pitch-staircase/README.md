# pitch-staircase plugin

The Pitch Staircase: a staircase of frequencies made by ratios, to hear as a scale or a chord and
keep as an action. Its block is `pitchstaircase`.

## Blocks

| Palette               | Blocks                                                                       |
| --------------------- | ---------------------------------------------------------------------------- |
| Tools (`tools.tools`) | `pitch-staircase` (Start, trigger `tool`): a click opens the Pitch Staircase |

The palette shows it holding sol 3. Each `music.pitch` or `music.hertz` block inside
gives one stair. Without one there is a single stair at sol 3.

## The tool

- The stairs are listed highest first. A higher stair is drawn shorter, as a string that sounds
  higher is shorter. Each stair shows its frequency, its nearest pitch and its ratio to the
  block it came from. The pitch is named as it is saved, spelled for the project's key, in the
  person's pitch names (`music.key`): ti♭ 4 in F major, never la♯ 4. A changed key shows
  straight away (`listenToKeyChanges`).
- **Clicking a stair** adds a new stair at its frequency times the ratio in the two boxes (3/2 to
  start), and plays it. A stair outside 27.5 Hz to 16744.04 Hz is refused, with a
  message; a stair already there is not added twice.
- **Play** beside a stair plays it. **Play chord** plays every stair together; **Play up and
  down** plays from the lowest stair to the highest and back. Each sound lasts one beat at the
  project's tempo (`music.tempo`), as a `sound` preview booked on the sound clock.
- **Undo** takes back the last stair added; **Clear** takes back every stair added. The stairs
  from blocks stay.
- The tool window keeps the stairs added in this browser for its tool block
  (`toolWindow.saveWork`, one staircase for each tool block in each project, the newest 20;
  `saved-stairs.ts`).
  Closing the tool and opening it again from the same block brings them back, Undo too, as long
  as each still grows from a stair the block gives. They are never kept in the project.
- **Save as action** writes a `stair` action (`stair1`, `stair2`… when taken) holding a block
  per stair, highest first, in one edit step: a `music.pitch` when the stair is a pitch of the
  scale, else a `music.hertz`. A stair made by clicking gets its hertz from a `logic.times`
  block: the first stair's hertz, with two decimals, times its ratio, like 196 × 3/2, so the
  exact ratio shows in the blocks. A stair from a block keeps its hertz, with two decimals. Inside an action these play as 1/4 notes. A pitch
  is written in letters spelled for the project's key setting, through music's `music.key`
  service: B♭ in F major, not A♯. A letter sounds the same with movable do on or off, so the
  action plays the stairs as heard. The action can play anywhere, so the key setting is the only
  key the tool can know.

## Needs

- `tools`: the Tools palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it reads and writes, the project's tempo, and `music.key` to spell and name pitches.
- `sound`: plays the stairs, with `playPreview`.
- `logic`: the action it writes.

## Services it gives

None.

## Messages it sends

None.
