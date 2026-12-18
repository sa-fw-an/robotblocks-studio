import type { PlainValue } from '@rbs/plugin-api';

const WEB_PROTOCOLS = ['http:', 'https:'];

// Typed by a person or set at build time, so it is checked: only a plain web address counts.
function cleanAddress(value: PlainValue | undefined): string | null {
  if (typeof value !== 'string' || !URL.canParse(value.trim())) return null;
  const url = new URL(value.trim());
  if (!WEB_PROTOCOLS.includes(url.protocol)) return null;
  // Plugins add their own path and query, so the address may not have its own.
  if (url.search !== '' || url.hash !== '') return null;
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}

/** The shared server's address: the one typed in Settings, else the one the app was built with, else none. */
export function chooseServerAddress(
  typed: PlainValue | undefined,
  built: string | undefined,
): string | null {
  return cleanAddress(typed) ?? cleanAddress(built);
}

/** The server address in these user settings, else the one the app was built with, else none. */
export function chosenServerAddress(values: Readonly<Record<string, PlainValue>>): string | null {
  return chooseServerAddress(values['app.serverAddress'], import.meta.env.VITE_RBS_SERVER);
}
