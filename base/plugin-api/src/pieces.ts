import type { ComponentType } from 'react';
import type { PluginApi } from './api';

/** The window spaces a plugin may put pieces in. The palette bar, workspace, run controls and notifications are the base's (09 §3). */
export type PieceSpace = 'toolbar.start' | 'toolbar.end' | 'stage' | 'side.panels' | 'status.bar';

/** What the base hands a piece's view: the plugin's own `api`, nothing else (09 §3.1). */
export type PieceProps = { api: PluginApi };

/** A button, panel or status item a plugin puts in a window space. Lower `order` comes first (09 §3.1, §3.2). */
export type PieceDefinition = {
  name: string;
  space: PieceSpace;
  order: number;
  // A full text key, like `logic.title`.
  label: string;
  // What the piece draws. A piece with `act` draws no toolbar button of its own, only what the button opens.
  view?: ComponentType<PieceProps>;
  // A toolbar piece's icon, one of the base's icon names. An unknown name shows the plain plugin icon (09 §3.2).
  icon?: string;
  // What pressing a toolbar piece does. With it, the base draws the piece's button from `label` and `icon`, and
  // moves it into More when the toolbar is too narrow. A piece without `act` draws itself and always stays.
  act?: (api: PluginApi) => void;
  // Only for the stage space: width ÷ height. The stage card keeps it and never stretches the view (09 §4.1).
  aspectRatio?: number;
};
