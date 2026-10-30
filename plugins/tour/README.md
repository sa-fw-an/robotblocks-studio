# tour plugin

The welcome tour and the guided tour. It has no blocks.

**The welcome tour** is v3's "Take a tour" window, told in our words: 33 slides, each with a
picture, a title and a few words, with previous and next arrows, a count and dots. It opens once
the welcome is answered, and again from its toolbar button or from Settings › Project. Until you
finish it or tick "Don't show again", it opens again at the start of each visit (the
`openAtStart` user setting). The slides come from v3's `HELPCONTENT` list (`js/turtledefs.js`),
in v3's order; slides about parts we don't have are left out (`slides.ts`). None of the pictures
are v3's image files: each is a small copy of the part of the window it talks about, built from the
window's own pieces (`pictures/`). The run tray is the Plugin API's `RunButtons`, the very buttons
the toolbar shows; icons are the Plugin API's `Icon`; blocks are drawn with the block editor's own
`drawOutline` and the theme's block colours; the turtle is the turtle plugin's own picture. The
copies borrow the window's class names (`rbs-…`) and theme variables, so they change with the
window, the theme, the block style and right to left.

**The guided tour** points at parts of the window: the first slide's "Show me around" runs five
steps (the palettes, the workspace, Play, the stage and Settings), and a slide's "Show me" points
at its one part. When the pointing ends, the slide it started from shows again.

The tour finds each part by its tour target name (`data-rbs-target`), never by page structure.
A step whose part is missing, hidden, not drawn or off screen is skipped, so a phone gets a
shorter tour. Neither window is modal: each takes focus, and Escape closes it.

## Words

English, Spanish and Arabic are written for this plugin. The other languages keep only v3's
human translations whose English is exactly the same as ours, and take the block words in the
pictures from the other plugins' own words; everything else falls back to English.

## Needs

Nothing. Optional: `turtle` (the turtle's slide shows its `picture`; with turtle off that slide
has no picture) and `stage` (the stage pictures take the background from `stage.picture`).

## Services it gives

None.

## Messages it sends

None. It listens to the base's `app.welcomed`, sent once the user has answered the welcome.
