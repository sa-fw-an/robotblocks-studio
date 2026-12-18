import type { PlainValue } from '@rbs/plugin-api';
import type { AppStorage } from '../storage';

/** The user's settings for this browser: read them, hear about changes, change one. */
export type UserSettings = {
  /** The stored values by full name, like `app.theme`. Each change makes a new object, so a view can compare. */
  read: () => Readonly<Record<string, PlainValue>>;
  /** Calls `listener` after every change. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  /** Changes one setting right away and stores it. A user setting is not an edit step, so undo skips it.
      Null forgets the user's own value, as Settings' Reset does, so the preset's value or the default shows. */
  change: (name: string, value: PlainValue) => Promise<void>;
};

/** Keeps the user settings read at start in memory, and writes each change through to storage. */
export function keepUserSettings(
  storage: Pick<AppStorage, 'writeUserSetting'>,
  storedValues: Readonly<Record<string, PlainValue>>,
): UserSettings {
  let values = storedValues;
  const listeners = new Set<() => void>();
  return {
    read: () => values,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    change(name, value) {
      values = { ...values, [name]: value };
      for (const listener of listeners) listener();
      return storage.writeUserSetting(name, value);
    },
  };
}
