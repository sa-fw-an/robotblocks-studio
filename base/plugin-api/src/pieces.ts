import type { ComponentType, ReactNode } from 'react';
import type { PluginApi } from './api';

/** The window spaces a plugin may put pieces in; `home` holds tiles on the Home screen, `intro` plays over
    the whole window on a first visit, and `stage.buttons` sits in the stage window's header, before its own
    buttons. The palette bar, workspace, run controls and notifications are the base's. */
export type PieceSpace =
  'toolbar.end' | 'stage' | 'stage.buttons' | 'status.bar' | 'home' | 'intro';

/** What the base hands a piece's view: the plugin's own `api`, nothing else. */
export type PieceProps = { api: PluginApi };

/** What the base hands an intro's view. The base owns leaving: Skip, any key, and the fade into the next screen. */
export type IntroProps = {
  api: PluginApi;
  // With reduced motion: show one still frame where nothing moves.
  isStill: boolean;
  // The base's Skip button. Show it with the intro's own buttons while the intro plays.
  skipButton: ReactNode;
  // Call once the intro has played to its end. The base fades to black, shows the chapter line, and fades up.
  end: () => void;
  // Call if the intro cannot play, like a browser without 3D. The base shows its own still title instead.
  fail: () => void;
};

/** What an intro piece plays, and the words (a full text key) the base shows on black before the next screen. */
export type IntroDefinition = { view: ComponentType<IntroProps>; chapterLine: string };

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
  // Only for a Home tile: a full text key for the one line under its title.
  about?: string;
  // What the piece draws. A piece with `act` draws no toolbar button of its own, only what the button opens.
  view?: ComponentType<PieceProps>;
  // A toolbar or stage button's icon, one of the base's icon names. An unknown name shows the plain plugin icon.
  icon?: string;
  // What pressing a toolbar or stage button does. With it, the base draws the piece's button from `label` and `icon`, and
  // moves it into More when the toolbar is too narrow. A piece without `act` draws itself and always stays.
  act?: (api: PluginApi) => void;
  // Only for a toolbar piece with `act`: the base calls it once and draws the button as each `show` says, ready
  // until the first. It gives back a function that stops watching. Only a ready button can move into More.
  watchButton?: (api: PluginApi, show: (state: PieceButtonState) => void) => () => void;
  // Only for the stage space: width ÷ height. The stage card keeps it and never stretches the view.
  aspectRatio?: number;
  // Only for the intro space: what plays. The first intro piece in order plays, once per user.
  intro?: IntroDefinition;
};
