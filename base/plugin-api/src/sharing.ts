import type { EditStep, Position } from './edit-steps';
import type { BlockId } from './project';

/** An edit step made here that the others don't have yet. No other step has its id. */
export type WaitingStep = { id: string; step: EditStep };

/** An edit step the server has numbered. It comes from outside, so the base checks it before it is used. */
export type NumberedStep = { isMine: boolean; step: unknown };

/** The open project while several people edit it. Every app takes in the same numbered steps in the same order. */
export type SharedProject = {
  /** How many numbered steps this app has taken in. */
  seq(): number;
  /** The steps made here that are not numbered yet, oldest first, as they fit after step `seq()`. */
  waiting(): readonly WaitingStep[];
  /** Takes in the next numbered steps, then puts the waiting ones back on top. Gives how many of those no longer fitted and were dropped.
   * A numbered step that doesn't fit changes nothing, the same in every app. Does nothing once the sharing has ended. */
  receive(steps: readonly NumberedStep[]): { dropped: number };
  /** Drops the oldest waiting step, like when the server can't take it. Gives how many of the others no longer fitted without it. */
  dropFirstWaiting(): { dropped: number };
  /** False once sharing has stopped, or another project was opened. */
  isOn(): boolean;
  /** The project after step `seq()`, as project.json text, without the waiting steps. */
  agreedText(): string;
  /** Stops sharing. The project stays open as it is. */
  stop(): void;
};

/** How to share the open project. */
export type SharingOptions = {
  /** How many numbered steps it already has. */
  seq: number;
  /** The project.json text the others have after step `seq`, to put in place of the open project's blocks, like when joining again. It ends the undo history. */
  agreedText?: string;
  /** Steps made here before that the others don't have yet, to put back on top, like after a reload. One that no longer fits is dropped. */
  waiting?: readonly WaitingStep[];
  /** Called after each edit made here. */
  onWaiting: () => void;
};

/** Where someone is in the workspace: their pointer, at 100% zoom from the workspace's start, and the blocks they selected. */
export type WorkspacePlace = Position & { blocks: readonly BlockId[] };

/** Someone else to show in the workspace. Their colour is one of the theme's colours for people, 0 to 7. */
export type ShownPerson = {
  id: string;
  name: string;
  color: number;
  // Null draws nothing, like while they are away.
  place: WorkspacePlace | null;
};

/** Editing the open project together with others. */
export type SharingApi = {
  /** Shares the open project. Opening another project ends it. An undo that no longer fits sends `program.undoDropped`. */
  start(options: SharingOptions): SharedProject;
  /** Calls `report` with this app's own place as the pointer moves over the workspace or the selection changes,
   * and with null once the pointer is gone and nothing is selected. A touch counts where it went down. Gives back a function that stops. */
  watchPlace(report: (place: WorkspacePlace | null) => void): () => void;
  /** Draws where these people are, in place of the ones drawn before. An empty list draws nobody. */
  showPeople(people: readonly ShownPerson[]): void;
};
