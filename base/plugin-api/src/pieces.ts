import type { ComponentType, ReactNode } from 'react';
import type { PluginApi } from './api';

/** The window spaces a plugin may put pieces in. `home` holds tiles on the Home screen, `intro` plays over the
    whole window on a first visit, `stage.buttons` sits in the stage window's header, before its own buttons, and
    `help.menu` and `add.menu` are items of the Help menu and of the side panel's Add menu. The rest is the base's. */
export type PieceSpace =
  | 'toolbar.end'
  | 'stage'
  | 'stage.buttons'
  | 'status.bar'
  | 'help.menu'
  | 'add.menu'
  | 'home'
  | 'intro';

/** What the base hands a piece's view: the plugin's own `api`, nothing else. */
export type PieceProps = { api: PluginApi };

/** What the base hands an intro's view. The base owns leaving: Skip, any key, and the fade into the next screen. */
export type IntroProps = {
  api: PluginApi;
  // With reduced motion: show one still frame where nothing moves.
  isStill: boolean;
  // The base's Skip button. Show it with the intro's own buttons while the intro plays.
  skipButton: ReactNode;
  // Call once the intro has played to its end. The base fades to black, then up into the next screen.
  end: () => void;
  // Call if the intro cannot play, like a browser without 3D. The base shows its own still title instead.
  fail: () => void;
};

/** What an intro piece plays. */
export type IntroDefinition = { view: ComponentType<IntroProps> };

/** How a toolbar or stage piece's button shows now: ready to press, greyed with words that say why, or hidden. */
export type PieceButtonState =
  { kind: 'ready' } | { kind: 'greyed'; why: string } | { kind: 'hidden' };

/** A button, panel or status item a plugin puts in a window space. Lower `order` comes first. */
export type PieceDefinition = {
  name: string;
  space: PieceSpace;
  order: number;
  // A full text key, like `logic.title`.
  label: string;
  // Only for a Home tile: a full text key for the one line under its title.
  about?: string;
  // What the piece draws. A piece with `act` draws no toolbar button of its own, only what the button opens.
  view?: ComponentType<PieceProps>;
  // A button's or menu item's icon, one of the base's icon names. An unknown name shows the plain plugin icon.
  icon?: string;
  // What pressing the piece's button or menu item does, which the base draws from `label` and `icon`. A toolbar button
  // moves into More when it doesn't fit. A piece without `act` draws itself and always stays; a menu space needs one.
  act?: (api: PluginApi) => void;
  // Only for a toolbar or stage piece with `act`: the base calls it once and draws the button as each `show` says, ready
  // until the first. It gives back a function that stops watching. Only a ready button can move into More.
  watchButton?: (api: PluginApi, show: (state: PieceButtonState) => void) => () => void;
  // Only for the stage space: width ÷ height. The stage card keeps it and never stretches the view.
  aspectRatio?: number;
  // Only for the stage space: the full name of the message that says a run has given it something to see. On a phone,
  // Play then brings the stage forward.
  shownOn?: string;
  // Only for the intro space: what plays. The first intro piece in order plays, once per user.
  intro?: IntroDefinition;
};
