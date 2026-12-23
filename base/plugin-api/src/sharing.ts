import type { EditStep } from './edit-steps';

/** An edit step made here that the others don't have yet. Its id is unique in this sharing. */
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
   * Throws when a numbered step doesn't fit: this app's project then differs from the others', so join again. */
  receive(steps: readonly NumberedStep[]): { dropped: number };
  /** Drops the waiting steps, like when the server can't take them. */
  dropWaiting(): void;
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
  /** Called after each edit made here. */
  onWaiting: () => void;
};

/** Editing the open project together with others. */
export type SharingApi = {
  /** Shares the open project. Opening another project ends it. An undo that no longer fits sends `program.undoDropped`. */
  start(options: SharingOptions): SharedProject;
};
