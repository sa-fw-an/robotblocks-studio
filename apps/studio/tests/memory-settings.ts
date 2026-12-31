import type { UserSettings } from '@rbs/app';
import type { PlainValue } from '@rbs/plugin-api';
import type { PluginSet } from '../src/app/plugin-set';

/** User settings kept in memory, as one browser's storage would keep them. */
export function makeMemorySettings(): UserSettings {
  let values: Record<string, PlainValue> = {};
  const listeners = new Set<() => void>();
  return {
    read: () => values,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change(name, value) {
      values = { ...values, [name]: value };
      for (const listener of listeners) listener();
      return Promise.resolve();
    },
  };
}

/** Settles after the plugin set's next rebuild. */
export function rebuilt(pluginSet: PluginSet): Promise<void> {
  return new Promise((resolve) => {
    const stop = pluginSet.subscribe(() => {
      stop();
      resolve();
    });
  });
}
