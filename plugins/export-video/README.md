# export-video plugin

Adds **Stage video (MP4)** to Settings › Project › Export…: a video of the stage, with the sound,
just as Play shows and plays it. It is made faster than real time from a headless render, not
recorded from the screen.

## How it works

- It asks for a headless render of the project. The render's bookings hold every stage drawing
  and sprite, and every sound, each at its run time (07 §13.2).
- **Pictures:** 30 frames a second, 960 by 720 pixels (the stage's 4:3 shape; H.264 needs even
  sizes). Frame `n` is the stage at run time `n / 30`. The stage plugin's `stage.picture`
  service paints each frame with `startFilm`: every booking due by then shows, whole, as live
  play shows it when it falls due. Only the drawings new since the frame before are painted.
- **Sound:** when the sound plugin is on, its `sound.render` service plays the sound bookings
  offline, as the WAV export does, and the sound becomes the video's AAC track. It goes into the
  file one second at a time, just before that second's frames, so the sound is never copied whole
  a second time and neither track waits long in memory for the other. Without the sound plugin,
  the video is silent.
- A 1.5 s tail keeps the last picture on screen while the last notes fade out.
- A video is cut at 10 minutes on computers and 3 minutes on phones and tablets (a finger as the
  main pointer), because the whole video is held in memory. A `forever` program is cut there too.
- The MP4 file is written by the mediabunny library, with the browser's own video and sound
  encoders (WebCodecs). The library loads only when a video is made, so it never slows start-up.
- A browser that can't encode H.264 video says "This browser can't make videos." and the export
  fails. A browser that can encode the pictures but not AAC sound makes the video without sound.

## Needs

- `stage`: its `stage.picture` service paints the frames.
- Optional: `sound`, whose `sound.render` service makes the sound track. With it off, the video
  is silent.

## Services it gives

None.

## Messages it sends

None.

## Exporters

- `export-video.mp4`: `.mp4`, `video/mp4`.
