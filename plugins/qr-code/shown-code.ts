import type { PluginApi } from '@rbs/plugin-api';
import type { QrCodeRequest } from './services';

/** The code whose dialog is open now, or null, and who to tell when that changes. */
export type ShownCode = {
  read: () => QrCodeRequest | null;
  change: (next: QrCodeRequest | null) => void;
  subscribe: (listener: () => void) => () => void;
};

// The piece that draws the dialog gets only the plugin's `api`, so each start's code is found by it.
const shownCodes = new WeakMap<PluginApi, ShownCode>();

/** Starts with no code open. */
export function startShownCode(api: PluginApi): ShownCode {
  let shown: QrCodeRequest | null = null;
  const listeners = new Set<() => void>();
  const made: ShownCode = {
    read: () => shown,
    change(next) {
      shown = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  shownCodes.set(api, made);
  return made;
}

/** The open code of this start of the plugin. */
export function findShownCode(api: PluginApi): ShownCode {
  const shown = shownCodes.get(api);
  if (shown === undefined) throw new Error('The qr-code plugin has not started');
  return shown;
}
