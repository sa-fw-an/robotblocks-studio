import type { PluginApi } from '@rbs/plugin-api';

// How long the start waits for a link's number before going on without it.
const INPUT_WAIT_MS = 10_000;

/** The whole number in the `arg` field of a page's JSON, like `{"arg": 7}`; undefined when there is none. */
export function readArg(body: unknown): number | undefined {
  if (typeof body !== 'object' || body === null || !('arg' in body)) return undefined;
  const { arg } = body;
  if (typeof arg !== 'number' && typeof arg !== 'string') return undefined;
  const whole = Number.parseInt(String(arg), 10);
  return Number.isNaN(whole) ? undefined : whole;
}

async function fetchArg(address: string): Promise<number | undefined> {
  const response = await fetch(address, { signal: AbortSignal.timeout(INPUT_WAIT_MS) });
  if (!response.ok) return undefined;
  const body: unknown = await response.json();
  return readArg(body);
}

/** Reads the number a link's `?inurl=` page gives. When it can't, it says so and gives undefined. */
export async function readLinkInput(api: PluginApi, address: string): Promise<number | undefined> {
  // No answer, a timeout and text that isn't JSON all mean the same here: no number.
  const input = await fetchArg(address).catch(() => undefined);
  if (input === undefined) api.notify('problems.inputUnread', { kind: 'warning' });
  return input;
}
