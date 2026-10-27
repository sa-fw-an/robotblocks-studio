# mic plugin

Blocks that listen through the microphone: how loud the room is, and the pitch of a sound. Copied from v3's `loudness` and `pitch` sensor blocks (`js/blocks/SensorsBlocks.js`). A teacher can turn it off for privacy without losing the other sensors.

## Blocks

| Palette | Blocks |
|---|---|
| Microphone | values `loudness` (0 to 100), `pitch-heard` (whole Hz) |

## Needs

- `sound`: the `sound.mic` service, the one shared microphone (07 §14).

## How it works

- `prepare` asks for the microphone only on Play of a project that uses a mic block, and never in a headless run (04 §11.6, 07 §13.2).
- A refused microphone gives one warning (read out by the screen reader), and the blocks read 0; the run goes on.
- Stop (`stopped`), a run that finishes by itself (`run.finished`) and turning the plugin off (`stop`) let go of the microphone.

## Services it gives

None.

## Messages it sends

None.
