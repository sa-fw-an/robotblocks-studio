import { isPlainObject } from '@rbs/plugin-api';
import type { PluginApi, SentMessage } from '@rbs/plugin-api';

/** The last text a `print` block showed, which the status bar piece draws (11 §5.1). */
export type PrintedLine = {
  read: () => string;
  subscribe: (listener: () => void) => () => void;
  show: (text: string) => void;
};

// A piece's view gets only its plugin's `api`, so each started plugin's line is found by its `api` (09 §3.1).
const lines = new WeakMap<PluginApi, PrintedLine>();

function makePrintedLine(): PrintedLine {
  let text = '';
  const listeners = new Set<() => void>();
  return {
    read: () => text,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    show(newText) {
      text = newText;
      for (const listener of listeners) listener();
    },
  };
}

function readText(message: SentMessage): string {
  const data = message.data;
  return isPlainObject(data) && typeof data.text === 'string' ? data.text : '';
}

/** Keeps the last printed text for this start of the plugin. Call it once, in `start`. */
export function startPrintedLine(api: PluginApi): void {
  const line = makePrintedLine();
  lines.set(api, line);
  api.messages.on('logic.printed', (message) => {
    line.show(readText(message));
  });
}

export function findPrintedLine(api: PluginApi): PrintedLine {
  const line = lines.get(api);
  if (line === undefined) throw new Error('The logic plugin has not started');
  return line;
}
