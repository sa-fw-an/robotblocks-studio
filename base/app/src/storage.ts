import type { PlainObject, PlainValue } from '@rbs/plugin-api';

/** Whether the open project is stored in this browser, for the "Saved" / "Saving…" words (09 §5). */
export type SaveState = 'saved' | 'saving' | 'failed';

/** What the rest of the App asks of browser storage (10 §7.1). Projects themselves are the storage part's own business. */
export type AppStorage = {
  /** The user's settings, by full name like `app.theme`. Unknown or broken values are left out (03 §12). */
  readUserSettings(): Promise<Record<string, PlainValue>>;
  writeUserSetting(name: string, value: PlainValue): Promise<void>;
  /** One project's view state, like zoom, pan and trash, or undefined if none is stored (08 §3). */
  readViewState(projectId: string): Promise<PlainObject | undefined>;
  writeViewState(projectId: string, viewState: PlainObject): Promise<void>;
  /** Calls `listener` whenever the save state changes. Gives back a function that stops listening. */
  onSaveState(listener: (state: SaveState) => void): () => void;
};
