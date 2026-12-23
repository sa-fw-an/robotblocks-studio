const WEB_PROTOCOLS = ['http:', 'https:'];

// Set by whoever builds the app, so it is checked: only a plain web address counts.
function cleanAddress(value: string | undefined): string | null {
  if (value === undefined || !URL.canParse(value.trim())) return null;
  const url = new URL(value.trim());
  if (!WEB_PROTOCOLS.includes(url.protocol)) return null;
  // Plugins add their own path and query, so the address may not have its own.
  if (url.search !== '' || url.hash !== '') return null;
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}

/** The server's address: the one the app was built with, or null when there is none. */
export function chooseServerAddress(): string | null {
  return cleanAddress(import.meta.env.VITE_RBS_SERVER);
}
