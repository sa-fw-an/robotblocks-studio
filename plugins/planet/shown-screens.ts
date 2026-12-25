/** The Planet page's lists: everyone's projects, my projects and my playlists. */
export type ListScreen = 'explore' | 'mine' | 'playlists';

/** What the Planet page shows: one of its lists, or one playlist. */
export type PageScreen = ListScreen | 'playlist';

/** What Planet shows now: nothing, its menu, or the Planet page at one of its screens. */
export type Shown = 'nothing' | 'menu' | PageScreen;

/** True when the Planet page covers the window. */
export function isPageShown(shown: Shown): shown is PageScreen {
  return shown !== 'nothing' && shown !== 'menu';
}
