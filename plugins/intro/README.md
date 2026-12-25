# intro plugin

The intro film that plays the first time someone opens the app. A quiet dusk world wakes up as code
blocks snap together: each block makes a sound, the town's windows light up, and the turtle wakes and draws
the app's logo in the sky. The lines become the solid logo, which flies to its place as the app's name comes
up beside it. It has no blocks.

## How it works

- **The seam.** The plugin gives one piece in the base's `intro` space (`main.ts`). The base plays it once
  per user and owns leaving: Skip, any key, a press, the fade to black and up into the
  picker, reduced motion, and the still title if the film cannot play.
- **The view** (`intro-film.tsx`) draws the letterbox bars, the captions, the page's own title and its
  line (`film-title.tsx`), Sound and the base's Skip button. Words come from `text/`.
- **The 3D world** lives in `film/` and is a live three.js scene, so it is easy to change. The view loads it
  with a dynamic `import()` only when the intro plays (`use-film.ts`), so three.js never weighs down the
  app's start. `film/start-film.ts` builds the scene, draws a frame for each moment, and gives up
  the canvas's 3D context when the view goes, which frees everything on the graphics card. Before it plays, it draws a few
  moments out of sight, so no shader or shape is built in the middle of the film. Between the slow parts of getting
  ready it lets the page answer, so Skip works on a slow computer too, and leaving ends the rest. A film not ready
  after 15 seconds gives way to the still title.
- **The camera** (`film/camera-path.ts`) glides on smooth curves through its keys, never swinging past a
  key into the grass. While the turtle draws, it follows the turtle's average place over a short stretch, so
  it does not jerk at the drawing's corners, and on a wide screen it keeps the block stack in view beside the
  drawing. A tall phone screen widens the view,
  and the 3D title, the logo beside its two lines, shrinks to fit across.
- **The light** comes from the sky itself: `film/sky.ts` paints a small picture of the sky every quarter
  second of film and lights everything with it, so dusk, night and morning each tint the whole world.
- **The picture** (`film/picture.ts`) smooths edges and adds a little glare round the brightest spots. If the
  first frames are slow, it drops the glare and the extra pixels, so slow computers get a lighter film. A computer
  without a graphics card (`graphics-card.ts`) gets the base's still title, as building the film would freeze the page.
- **The logo** is one set of outlines (`film/logo-shape.ts`, checked against the icon file). The turtle's walk
  follows them (`film/logo-drawing.ts`, `film/turtle-walk.ts`), and the solid parts grow in the same places,
  then fly to the title (`film/logo-flight.ts`).
- **Trees** are flat cards with pictures of leaves or pine branches (`film/leaf-pictures.ts`), lit as one
  round crown.
- **The clouds** (`film/clouds.ts`) are painted once from noise as plain data, so their soft edges show
  no dark rim. Each cloud's sunlit side takes the light's colour and its shaded side the sky's.
- **The same every time.** The world is built from one seeded list of random numbers (`film/land.ts`) and
  noise made from the spot alone (`film/noise.ts`), never `Math.random()`.
- **Timing.** Every moment is in seconds from the film's start (`film-times.ts`). The words over the film
  are a list of beats (`beats.ts`); the sounds are a list too (`film-sounds.ts`). The 3D frames follow the
  page clock through `requestAnimationFrame`; this is page motion, not program time.
- **The real app's parts.** Blocks are built from the Plugin API's own `drawOutline` and block sizes
  (`film/story-blocks.ts`, `film/block-body.ts`). The turtle has the colours of the turtle plugin's
  picture on a more lifelike body (`film/turtle-model.ts`, `film/turtle-shell.ts`, `film/turtle-skin.ts`).
- **Colours** are all in `colors.ts`. The block colours are the Light theme's Soft
  colours, so the film looks the same in every theme. A test checks they still
  match the theme file and the turtle plugin.
- **Sound** is off at first. The Sound button plays the film's soft notes with plain Web Audio inside the
  plugin (`sound-player.ts`), from the moment it is pressed. It does not use the sound plugin, which may
  be off on a first visit.
- **Reduced motion** shows one still frame of the end of the film, with the page's own title, its
  line and a Continue button.
- **Title font.** The 3D letters use three.js's Helvetiker Bold font, bundled with the plugin's code
  (credits in `NOTICE.md`).

## Words

Every language has its own words in `text/`.

## Needs

None.

## Services it gives

None.

## Messages it sends

None.
