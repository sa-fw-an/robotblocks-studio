# camera plugin

Blocks that take pictures from the camera, for the media plugin's `show` and avatar blocks. Copied from v3's `camera`, `video` and `stop media` blocks (`js/blocks/MediaBlocks.js`). Video stays on this device: the camera's picture never leaves the page. A teacher can turn it off for privacy without losing the other media blocks.

## Blocks

| Palette | Blocks |
|---|---|
| Camera | values `camera`, `video` (each a `media.picture`); command `stop-camera` |

- `camera` gives a picture of what the camera sees now, as a JPEG `data:` URL.
- `video` gives a new picture each time it runs. v3 showed live video; ours plays when `show` runs in a loop, because the stage has no video yet (CONTRACT §9).
- `stop-camera` lets go of the camera, so its light goes off.

## Needs

- `stage`, where the pictures are shown.
- `media`, which owns the `media.picture` value type the blocks give.

## How it works

- `prepare` asks for the camera only on Play of a project that uses `camera` or `video`, and never in a headless run (04 §11.6, 07 §13.2). In a headless render the blocks give empty pictures, even while the camera is open. The camera plays into a video element that is never put on the page.
- A refused camera gives one warning (read out by the screen reader) and empty pictures, so `show` shows nothing and the run goes on.
- Stop (`stopped`, also while Play still waits for an answer), a run that finishes by itself (`run.finished`), `stop-camera` and turning the plugin off (`stop`) let go of the camera. A camera allowed, or a video that starts, after Stop is let go at once. Two Plays while the user is still answering share one ask.

## Services it gives

- `camera`, for its own blocks: open, snapshot and close.

## Messages it sends

None.
