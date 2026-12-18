# tour plugin

The welcome tour and the guided tour. It has no blocks.

**The welcome tour** is a "Take a tour" window: 21 slides, each with a picture, a title and a few
words, with previous and next arrows, a count and dots. It opens by itself only on the first
visit, once the welcome is answered. After that it opens only from its toolbar button, the compass
(in More on a narrow window). It keeps no setting. The slides are listed in `slides.ts`, in this
order: welcome, the turtle, "Who's making today?", Home, the toolbar, the project menu, the
palettes in the rail and side panel, the block menu, delete with the trash and undo, the workspace, Play and Stop, Step and
Slow, the stage window and its tray, the stage's Grid, Wrap and Clear, the tools list and the tool
recipe, Ask, Planet and Lessons, Settings, Help, the keyboard, and the end. Which slides were seen
is kept only while the tour is open, never stored, so slides can be added or removed freely.

None of the pictures are image files: each is a small copy of the part of the window it talks
about, built from the window's own pieces (`pictures/`): the toolbar and its menus
(`toolbar-pictures.tsx`), the picker and Home (`start-pictures.tsx`), the rail, side panel and tool
windows (`panel-pictures.tsx`), the stage (`stage-pictures.tsx`), and the workspace, its menus,
Settings and the keyboard (`window-pictures.tsx`). The run buttons are the Plugin API's
`RunButtons`, the very buttons the toolbar shows; a tool window's action bar, chips and status line
are the Plugin API's tool recipe parts; icons are the Plugin API's `Icon`; blocks are drawn with the
block editor's own `drawOutline` and the theme's block colours; the turtle is the turtle plugin's own
picture, and the app's icon is the one the page gives the browser tab, as the toolbar's Home button
shows it. The copies borrow the window's class names (`rbs-…`) and theme variables, so they change
with the window, the theme, the block style and right to left. A wide picture is drawn smaller to
fit, and on a phone, where the slides fill the screen, wide pictures stack.

**The guided tour** points at parts of the window: the first slide's "Show me around" runs five
steps (the palettes, the workspace, Play, the stage and Settings), and a slide's "Show me" points
at its one part. When the pointing ends, the slide it started from shows again.

The tour finds each part by its tour target name (`data-rbs-target`), never by page structure.
A step whose part is missing, hidden, not drawn or off screen is skipped, so a phone gets a
shorter tour. Neither window is modal: each takes focus, and Escape closes it.

## Words

Every language has all the tour's words. The words in the pictures are copied from the window's and
the other plugins' own words in that language, so a picture says what the window says.

## Needs

Nothing. Optional: `turtle` (the turtle's slide shows its `picture`; with turtle off that slide
has no picture) and `stage` (the stage pictures take the background from `stage.picture`).

## Services it gives

None.

## Messages it sends

None. It listens to the base's `app.welcomed`, sent once the user has answered the welcome.
