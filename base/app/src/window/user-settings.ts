import type { PlainValue } from '@rbs/plugin-api';
import type { AppStorage } from '../storage';

/** The user's settings for this browser: read them, hear about changes, change one (09 §12). */
export type UserSettings = {
  /** The stored values by full name, like `app.theme`. Each change makes a new object, so a view can compare. */
  read: () => Readonly<Record<string, PlainValue>>;
  /** Calls `listener` after every change. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  /** Changes one setting right away and stores it. A user setting is not an edit step, so undo skips it (09 §12). */
  change: (name: string, value: PlainValue) => Promise<void>;
};

/** Reads the stored user settings once, then keeps them in memory and writes each change through. */
export async function loadUserSettings(storage: AppStorage): Promise<UserSettings> {
  let values = await storage.readUserSettings();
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
