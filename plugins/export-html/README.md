# export-html plugin

Adds "Web page that plays it (HTML)" to Settings › Project › Export…: one standalone HTML file that plays the project, with no editor and no install. The app builds the play-only page and puts the project in it as JSON data (`ctx.playerPage()`), with its added pictures and sounds as base64 text, so they show and play in the page too. The project is never run as code.

It also opens such a page again: its file opener (`open-page.ts`) reads the `rbs-project` element of an `.html` file with `JSON.parse` only, packs the project and its files into our save file (a zip of `project.json` and each file at its path, made with fflate), and hands it to `api.files.openProject`. The app then opens it the normal way: it asks "Replace or merge?", runs the open check and keeps the files only then. A page without that element, or with a file that isn't base64, is a problem for this opener, so the old-project importer may read it instead.

## Needs

Nothing.

## Services it gives

None.

## Messages it sends

None.
