import type { PlainValue } from '@rbs/plugin-api';

/** The `web-links` service: the page addresses a link gave this visit, for the plugin's own blocks. */
export type WebLinksService = {
  /** The number the page's `?inurl=` address gave, read before the run; undefined without one. */
  linkInput(): number | undefined;
  /** Sends `{"result": value}` to the page's `?outurl=` address. False when the page has none it may send to. */
  returnValue(value: PlainValue): boolean;
  /** Opens a page of this app, like `/?id=rain-song&run=true`, in a new tab. False for an address on another site. */
  openPage(address: string): boolean;
  /** Opens the side panel at a palette by its name, like `rhythm` or `music.rhythm`. False when no palette has that name. */
  showPalette(name: string): boolean;
};
