import type { BlockId } from './project';

/** Something one press in the app does, like opening a tool or saving a picture: its name for `run`, its words, and one line on what it is for, when it has one. */
export type AppAction = { name: string; words: string; about?: string };

/** A plugin that is off, that the user can turn on: its name, its title, and what it is for. */
export type OffPlugin = { name: string; title: string; description: string };

/** What a press in the app can do, for a plugin that does things for the user when asked. */
export type ActionsApi = {
  /** Every action the app has now, from every plugin that is on: opening each tool, each exporter, and the buttons of the window and the project menu. */
  list(): readonly AppAction[];
  /** Does one, as its button would. Gives false when there is no such action, or its button can't be pressed now. */
  run(name: string): Promise<boolean>;
  /** Gives the open project this title, as typing one in the title box does. */
  rename(title: string): Promise<void>;
  /** Every plugin that is off and that the user can turn on, with its words. */
  listOffPlugins(): readonly OffPlugin[];
  /** Turns plugins on, by name, as their switches in Settings do. What they need comes on too, and every plugin starts again. */
  turnOnPlugins(plugins: readonly string[]): void;
  /** Plays the whole project from the moment this block first runs, or with `isLooping` plays the block again and again until Stop. Gives false, and plays nothing, when Play never gets to the block, or a looped block takes no time. */
  playFrom(block: BlockId, options?: { isLooping?: boolean }): Promise<boolean>;
};
