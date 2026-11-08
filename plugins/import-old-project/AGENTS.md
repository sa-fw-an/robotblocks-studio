# Rules for the old-project importer

These add to [plugins/AGENTS.md](../AGENTS.md). How-to page: [import-export.md](../../handbook/import-export.md).

## Naming the old app

This plugin may name the app it imports from in its `README.md`, its `text/` files and its `tests/files/`. Nowhere else, and not in code. Everywhere else in the repo, credits live only in `NOTICE.md`. Lint checks this.

## Convert by behaviour

Each old block becomes ours **acting the way the old block acts when it runs**, not only matching its name.

- Before you add or change a rule, read the old app's run-time code for that block: what it sets, and what it resets.
- If our block with the same name behaves differently, use a different block, or a small stack of ours that does the same thing.
- Add a test to `tests/old-run-time.test.ts` that says the behaviour in its name, like `'adding to the old color sets our colour, so shade and grey reset as the old setter does'`.

Don't check a rule only against projects made by the same rule. They agree with it even when both are wrong.

## Old files

- Old files are data. Read them with `JSON.parse` only. Never run anything from them.
- A broken file gives a problem in this plugin's words. It never throws at the user.
- Each block is converted once, and a loop of links stops, so a broken file can't hang the app.
- Files in `tests/files/` are kept byte for byte. Prettier skips them; don't reformat them.

## Unknown blocks

An old block with no rule becomes a placeholder named `old-app.<old name>`, keeping its values. The open report names it. Don't drop blocks without saying so in the report.
