import type { ComponentType } from 'react';
import type { PluginApi } from './api';

/** The window spaces a plugin may put pieces in. The palette bar, workspace, run controls and notifications are the base's. */
export type PieceSpace = 'toolbar.end' | 'stage' | 'status.bar';

/** What the base hands a piece's view: the plugin's own `api`, nothing else. */
export type PieceProps = { api: PluginApi };

/** How a toolbar piece's button shows now: ready to press, greyed with words that say why, or hidden. */
export type PieceButtonState =
  { kind: 'ready' } | { kind: 'greyed'; why: string } | { kind: 'hidden' };

/** A button, panel or status item a plugin puts in a window space. Lower `order` comes first. */
export type PieceDefinition = {
  name: string;
  space: PieceSpace;
  order: number;
  // A full text key, like `logic.title`.
  label: string;
  // What the piece draws. A piece with `act` draws no toolbar button of its own, only what the button opens.
  view?: ComponentType<PieceProps>;
  // A toolbar piece's icon, one of the base's icon names. An unknown name shows the plain plugin icon.
  icon?: string;
  // What pressing a toolbar piece does. With it, the base draws the piece's button from `label` and `icon`, and
  // moves it into More when the toolbar is too narrow. A piece without `act` draws itself and always stays.
  act?: (api: PluginApi) => void;
  // Only for a toolbar piece with `act`: the base calls it once and draws the button as each `show` says, ready
  // until the first. It gives back a function that stops watching. Only a ready button can move into More.
  watchButton?: (api: PluginApi, show: (state: PieceButtonState) => void) => () => void;
  // Only for the stage space: width ÷ height. The stage card keeps it and never stretches the view.
  aspectRatio?: number;
};
