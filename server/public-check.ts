import type { Environment } from './config.ts';

// The address of this computer, by any of its names.
const OWN_NAMES = ['localhost', '127.0.0.1', '[::1]'];

/** True for a host name that means this computer. */
export const isOwnName = (hostname: string): boolean => OWN_NAMES.includes(hostname);

function isOnTheInternet(origin: string): boolean {
  const { protocol, hostname } = new URL(origin);
  return protocol === 'https:' && !isOwnName(hostname);
}

function isFilledIn(environment: Environment, name: string): boolean {
  return (environment[name] ?? '').trim() !== '';
}

function needs(environment: Environment, names: string[], why: string): void {
  for (const name of names) {
    if (!isFilledIn(environment, name)) throw new Error(`A public server needs ${name}: ${why}`);
  }
}

/** True when people on the internet may reach the server: PUBLIC says so, or an app page on the internet may call it. */
export function isPublicServer(saysPublic: boolean, allowedOrigins: readonly string[]): boolean {
  return saysPublic || allowedOrigins.some(isOnTheInternet);
}

/** Stops a public server from starting with settings that are only safe on your own computer. */
export function checkPublicSettings(
  environment: Environment,
  allowedOrigins: readonly string[],
): void {
  needs(environment, ['ALLOWED_ORIGINS'], 'the https address of the app that may call it');
  for (const origin of allowedOrigins) {
    if (isOnTheInternet(origin)) continue;
    throw new Error(`A public server takes only https app addresses, not ${origin}`);
  }
  if (environment.GIT_PLANET === 'on') {
    needs(environment, ['PLANET_STORAGE_MB'], 'how much Planet may keep on the disk');
  }
  if (isFilledIn(environment, 'AI_BASE_URL') && isFilledIn(environment, 'AI_MODEL')) {
    const limits = ['AI_PER_MINUTE', 'AI_PER_CALLER_DAILY', 'AI_DAILY_TOTAL'];
    needs(environment, limits, 'how often other people may use your AI key');
  }
}
