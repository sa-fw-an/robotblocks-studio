import { createContext } from 'react';
import type { PaletteGroup } from '../../palette-list';

/** The rail asks the side panel to show this palette. A new object each time, so asking again scrolls again. */
export type PaletteJump = { palette: string };

/** How the window and the palette bar in its side panel reach each other: the palette bar tells the rail which
    palettes it shows, and the rail asks it to show one. A tap that adds blocks tells the window, so a phone's
    drawer can make way for them. The workspace's search and its palettes key ask for the palette bar to show. */
export type BlocksLink = {
  jump: PaletteJump | undefined;
  showPalettes: (groups: PaletteGroup[]) => void;
  tellBlocksAdded: () => void;
  openPalettes: () => void;
};

/** The window hands the link down to the palette bar. Without a window, as in the editor's own tests, it is undefined. */
export const BlocksLinkContext = createContext<BlocksLink | undefined>(undefined);
