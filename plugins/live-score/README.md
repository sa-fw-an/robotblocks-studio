# live-score plugin

The Live score tool: the program drawn as sheet music while it plays, one timeline for every
turtle (thread). It draws only what really played, from messages; nothing is read from the
project.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `live-score` (Start, trigger `tool`): a click opens the Live score |

## The tool

- The plugin keeps the score from its start, so a window opened mid-run shows the run from its
  first note. `run.started` empties it; Stop leaves it on screen until the next Play.
- Each thread is named by its Start block, or "turtle 2" when that has no name. Thread ids count
  from 1 in the order of the `run.threadStarted` messages.
- The window draws again at most once a screen frame, and only after a change.

The parts, each in its own file:

- `read-messages.ts`: checks each message's fields, since they come from other plugins;
- `live-score.ts`: the score model, plain data and plain functions, tested without React;
- `bars.ts`: which bar each note starts in, from music's meter;
- `score-keeper.ts`: listens to the messages and keeps the score for the window;
- `tools/`: the window's view.

## Needs

- `tools`: its block sits in the Tools palette.
- `music`: the notes it draws come from `music.notePlayed`, the bars from `music.meterChanged`.
- `score`: the drum places on the drum staff, the same table the sheet music exporters use.
- `drums` (optional): drums only play with it on.
- `turtle` (optional): the moves come from `turtle.moved`.

## Services it gives

None.

## Messages it sends

None.
