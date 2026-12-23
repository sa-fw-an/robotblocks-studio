# camera plugin

Blocks that take pictures from the camera, for the media plugin's `show` and avatar blocks. Video stays on this device: the camera's picture never leaves the page. A teacher can turn it off for privacy without losing the other media blocks.

## Blocks

| Palette | Blocks |
|---|---|
| Camera | values `camera`, `video` (each a `media.picture`); command `stop-camera` |

- `camera` gives a picture of what the camera sees now, as a JPEG `data:` URL.
- `video` gives a new picture each time it runs, so it plays when `show` runs in a loop, because the stage has no video yet. The loop changes one picture while the turtle stays in place, so pictures don't pile up.
- `stop-camera` lets go of the camera, so its light goes off.

## Needs

- `stage`, where the pictures are shown.
- `media`, which owns the `media.picture` value type the blocks give.

## How it works

- `prepare` asks for the camera only on Play of a project that uses `camera` or `video`, and never in a headless run. In a headless render the blocks give empty pictures, even while the camera is open. The camera plays into a video element that is never put on the page.
- A refused camera gives one warning (read out by the screen reader) and empty pictures, so `show` shows nothing and the run goes on.
- Stop (`stopped`, also while Play still waits for an answer), a run that finishes by itself (`run.finished`), `stop-camera` and turning the plugin off (`stop`) let go of the camera. A camera allowed, or a video that starts, after Stop is let go at once. Two Plays while the user is still answering share one ask.

## Services it gives

- `camera`, for its own blocks: open, snapshot and close.
- `camera.photo`, for a tool that wants one still photo: `takePhoto` asks for the camera on the tool's click, takes one still photo and lets the camera go at once. It uses its own short stream, so it never opens or closes the camera Play uses.
- `camera.stream`, for a tool that shows live video, like the LEGO scanner's live camera. `start` asks for the camera on the tool's click and gives the live video; `stop` stops every track, so the light goes off. `state` says where it is: `off`, `asking`, `live` or `refused`, and `listen` tells each change. One stream at a time: a second `start` while live gives the same video, and a camera allowed after `stop` is let go at once. It is its own stream too, so it never opens or closes the camera Play uses. Turning the plugin off stops it.
- Turning the camera plugin off removes both tool services, so a tool shows no camera button. Types in `services.ts`.

## Messages it sends

None.
