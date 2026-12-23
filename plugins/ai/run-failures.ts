import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, PlainValue, PluginApi } from '@rbs/plugin-api';

/** The last block that failed in this run: its id, and the error code and details the engine gave. */
export type Failure = { block: BlockId; code: string; params: PlainValue };

// The engine says when a block fails, but no one can ask it later, so the last one is kept here.
let lastFailure: Failure | undefined;

/** The failure a `run.blockFailed` message tells of, or undefined when its data has another shape. */
export function readFailure(data: PlainValue): Failure | undefined {
  if (!isPlainObject(data)) return undefined;
  const { block, code, params } = data;
  if (typeof block !== 'string' || typeof code !== 'string') return undefined;
  return { block, code, params: params ?? null };
}

/** Keeps the last block that failed, until the next Play or the next project. Called in the plugin's `start`. */
export function watchFailures(api: PluginApi): void {
  lastFailure = undefined;
  api.messages.on('run.blockFailed', (message) => {
    lastFailure = readFailure(message.data) ?? lastFailure;
  });
  for (const message of ['run.started', 'program.opened']) {
    api.messages.on(message, () => {
      lastFailure = undefined;
    });
  }
}

/** The last block that failed since Play was pressed, or undefined when none has. */
export function findLastFailure(): Failure | undefined {
  return lastFailure;
}
