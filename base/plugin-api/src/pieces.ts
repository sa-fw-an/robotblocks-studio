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
  view: ComponentType<PieceProps>;
  // A toolbar piece's icon, one of the base's icon names, shown when the piece moves into More. An unknown name shows the plain plugin icon (09 §3.2).
  icon?: string;
  // Only for the stage space: width ÷ height. The stage card keeps it and never stretches the view (09 §4.1).
  aspectRatio?: number;
};
