# export-video plugin

Adds two ways to make a video. They do different jobs, and their names say which:

- **Stage video, made from the blocks (MP4)** in the project menu's Export…: a video of the
  stage, with the sound, just as Play shows and plays it. It is made faster than real time from a
  headless render, not recorded from the screen, so it is always smooth, but nothing the user does
  while it is made is in it.
- **Record a live video**, a button in the stage window's header: a live recording of a run as it
  plays, so a run that uses the mouse, keys, microphone or camera can be filmed too, and so can
  the whole window.

## How the MP4 export works

- It asks for a headless render of the project. The render's bookings hold every stage drawing
  and sprite, and every sound, each at its run time.
- **Pictures:** 30 frames a second, 960 by 720 pixels (the stage's 4:3 shape; H.264 needs even
  sizes). Frame `n` is the stage at run time `n / 30`. The stage plugin's `stage.picture`
  service paints each frame with `startFilm`: every booking due by then shows, whole, as live
  play shows it when it falls due. Only the drawings new since the frame before are painted.
- **Sound:** when the sound plugin is on, its `sound.render` service plays the sound bookings
  offline, as the WAV export does, and the sound becomes the video's AAC track. It goes into the
  file one second at a time, just before that second's frames, so the sound is never copied whole
  a second time and neither track waits long in memory for the other. Without the sound plugin,
  the video is silent.
- While the frames are made, a bar shows how much is done, with **Cancel**, which stops at the next
  frame and saves nothing.
- A 1.5 s tail keeps the last picture on screen while the last notes fade out.
- A video is cut at 10 minutes on computers and 3 minutes on phones and tablets (a finger as the
  main pointer), because the whole video is held in memory. A `forever` program is cut there too.
- The MP4 file is written by the mediabunny library, with the browser's own video and sound
  encoders (WebCodecs). The library loads only when a video is made, so it never slows start-up.
- A browser that can't encode H.264 video says "This browser can't make videos." and the export
  fails. A browser that can encode the pictures but not AAC sound makes the video without sound.

## How Record works

- Press **Record a live video** to start. While it records, the button gives way to a red light, the
  time so far and **Stop recording**, and the status bar says **Recording**, so it shows even while
  the stage is minimized. Press Stop to stop: the video downloads as `Recording.webm` (`Recording.mp4` in Safari, which records only MP4).
- The setting **Record a video of** says what it films:
  - **The whole window, with sound** (the default): the browser asks which tab, window or screen
    to share, with this tab offered first, and films it with its sound. The browser's own "Stop
    sharing" stops and saves the recording too.
  - **Only the stage, with sound**: each screen frame, the stage plugin's `stage.picture` service paints
    the stage as it shows now (`paintNow`) onto a 960 by 720 canvas, and that canvas is filmed
    at 30 frames a second. A frame that is still painting skips the next one. The sound comes
    from the sound plugin's `sound.output` service, just as the speakers play it; with the sound
    plugin off, this video is silent.
  - Phones and tablets can't share the window, so there Record always films only the stage.
- The browser's own MediaRecorder writes the file, handing over a piece every 200 ms. After a
  recording stops, every track it filmed is stopped, so the browser stops sharing.
- An empty recording saves nothing and says so. If the user says no to sharing, the app says
  recording didn't start. Switching the plugin off stops and saves a recording that is running.
- The button hides in a browser that can't record video.

## Needs

- `stage`: its `stage.picture` service paints the frames, and the stage for Record's "only the
  stage" choice.
- Optional: `sound`, whose `sound.render` service makes the MP4's sound track, and whose
  `sound.output` service gives the live sound for Record's "only the stage" choice. With it off,
  both videos are silent.

## Services it gives

None.

## Messages it sends

None.

## Settings

- `export-video.recordWhat` (user): `window` (default) or `stage`, what Record films.

## Pieces

- `export-video.record` in `stage.buttons`: the Record button, and while recording, the light, time
  and Stop.
- `export-video.recording` in `status.bar`: the light and "Recording" while a recording runs.

## Exporters

- `export-video.mp4`: `.mp4`, `video/mp4`.
