# tour plugin

A short guided tour of the window: the palettes, the workspace, Play, the stage and Settings.
It starts once after the welcome, and again from its toolbar button or from Settings › Project.
It has no blocks.

The tour finds each part by its tour target name (`data-rbs-target`), never by page structure.
A step whose part is missing, hidden, not drawn or off screen is skipped, so a phone gets a
shorter tour. The card is not modal: it takes focus, Escape or Skip ends it, and focus goes
back to the tour button.

## Needs

Nothing.

## Services it gives

None.

## Messages it sends

None. It listens to the base's `app.welcomed`, sent once the user has answered the welcome.
