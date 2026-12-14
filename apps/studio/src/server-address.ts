import type { PlainValue } from '@rbs/plugin-api';

const WEB_ADDRESS = /^https?:\/\/\S+$/;

// Typed by a person or set at build time, so it is checked: only a web address counts, without its last slashes.
function cleanAddress(value: PlainValue | undefined): string | null {
  if (typeof value !== 'string') return null;
  const address = value.trim().replace(/\/+$/, '');
  return WEB_ADDRESS.test(address) ? address : null;
}

/** The shared server's address: the one typed in Settings, else the one the app was built with, else none. */
export function chooseServerAddress(
  typed: PlainValue | undefined,
  built: string | undefined,
): string | null {
  return cleanAddress(typed) ?? cleanAddress(built);
}
