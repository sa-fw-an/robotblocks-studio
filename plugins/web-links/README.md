# web-links plugin

Blocks for a project opened from another web page: read a number the page gives, send a result back
to it, open another project of this app by its address, and open a palette.

## Blocks

| Palette | Blocks |
|---|---|
| Links (`links`) | `return-to-url` (Command): sends a value back. `link-input` (Value): the number the link gave. `open-project` (Command): opens a page of this app in a new tab. `open-palette` (Command): opens a palette in the side panel. |

## How it works

- **A link's addresses.** A page can open the app with `?inurl=` and `?outurl=`, like
  `/?inurl=/lesson/7.json&outurl=/lesson/7/answer`. Names are read in any case. Each address must
  be on this app's own site or on the server's (`api.server.address()`); an address on another
  site is left out (`page-addresses.ts`).
- **The number.** As it starts, the plugin fetches the `inurl` page, waiting up to 10 seconds. The
  page answers with JSON like `{"arg": 7}`; `arg` is read as a whole number and nothing else in the
  answer is used (`link-input.ts`). A run waits for it in `prepare`. When it can't be read, a
  notification says so and `link-input` stops with a kind error.
- **Sending back.** `return-to-url` posts `{"result": value}` to the `outurl` address, as plain
  text so the browser sends it without asking the other site first. A notification says whether
  it went. Without an `outurl`, the block stops with a kind error.
- **Opening a project.** `open-project` takes an address on this app's site, like
  `/?id=rain-song&run=true`, and opens it in a new tab that can't reach back into this one. When
  the browser stops the tab, a notification offers an Open button. An address on another site
  stops the block with a kind error.
- **Opening a palette.** `open-palette` takes a palette's short or full name, in any case, like
  `rhythm` or `music.rhythm`, and asks the window to show it with `api.tools.showPalette`. Only
  palettes that hold a block of a plugin that is on count, the first in load order. The older names
  `widgets` and `mouse` find `tools` and `ensemble` (`palette-names.ts`). An unknown name stops the
  block with a kind error.
- A headless run, as for an export, sends, opens and shows nothing (`link-service.ts`).
- Opening a Planet project by `?id=` is the planet plugin's.

## Needs

None.

## Services it gives

- `web-links`: `linkInput()`, `returnValue(value)`, `openPage(address)` and `showPalette(name)`, for
  its own blocks.

## Messages it sends

None.
