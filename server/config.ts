import { checkPublicSettings, isPublicServer } from './public-check.ts';

/** The port the server listens on without PORT. */
export const DEFAULT_PORT = 8787;
// Only this computer can reach the server, unless HOST says otherwise.
const DEFAULT_HOST = '127.0.0.1';
const HIGHEST_PORT = 65535;
// The dev app and the built app's preview, as Vite serves them.
const DEFAULT_ORIGINS = 'http://localhost:5173,http://localhost:4173';

/** The environment variables, as Node reads them from `server/.env` and the shell. */
export type Environment = Readonly<Record<string, string | undefined>>;

/** What the server needs to start. Each feature reads its own variables from `environment`. */
export type Config = {
  port: number;
  host: string;
  allowedOrigins: string[];
  // Where the reports page is, or undefined for none. Its host is this computer only, unless REPORTS_HOST says otherwise.
  reportsPort: number | undefined;
  reportsHost: string;
  // Behind a proxy every call comes from the proxy's address; then the caller's own is in X-Forwarded-For.
  trustsProxy: boolean;
  environment: Environment;
};

function readPort(environment: Environment, name: string): number | undefined {
  const text = environment[name];
  if (text === undefined || text === '') return undefined;
  const port = Number(text);
  if (!Number.isInteger(port) || port < 1 || port > HIGHEST_PORT) {
    throw new Error(`${name} must be a whole number from 1 to ${HIGHEST_PORT}, not "${text}"`);
  }
  return port;
}

function readHost(text: string | undefined): string {
  return text === undefined || text === '' ? DEFAULT_HOST : text;
}

// A browser sends its page's origin exactly like this, so anything else, like * or a path, would never match.
function checkOrigin(text: string): string {
  if (URL.canParse(text) && new URL(text).origin === text) return text;
  throw new Error(`ALLOWED_ORIGINS takes addresses like https://app.example.org, not "${text}"`);
}

function readOrigins(text: string | undefined): string[] {
  const list = text === undefined || text === '' ? DEFAULT_ORIGINS : text;
  return list
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '')
    .map(checkOrigin);
}

// `yes`, or left out. Any other word stops the server, so a typo never leaves a safety setting off unseen.
function readYes(environment: Environment, name: string): boolean {
  const text = environment[name] ?? '';
  if (text !== '' && text !== 'yes') throw new Error(`${name} must be yes or empty, not "${text}"`);
  return text === 'yes';
}

/** A whole number above 0 from the variable `name`, or `fallback` when it is left out. */
export function readCount(text: string | undefined, name: string, fallback: number): number {
  if (text === undefined || text.trim() === '') return fallback;
  const count = Number(text);
  if (!Number.isInteger(count) || count < 1) {
    throw new Error(`${name} must be a whole number above 0, not "${text}"`);
  }
  return count;
}

/** Reads the server's settings from the environment, with a default for each one left out. Throws when they are wrong, or not safe for a public server. */
export function readConfig(environment: Environment): Config {
  const allowedOrigins = readOrigins(environment.ALLOWED_ORIGINS);
  if (isPublicServer(readYes(environment, 'PUBLIC'), allowedOrigins)) {
    checkPublicSettings(environment, allowedOrigins);
  }
  return {
    port: readPort(environment, 'PORT') ?? DEFAULT_PORT,
    host: readHost(environment.HOST),
    reportsPort: readPort(environment, 'REPORTS_PORT'),
    reportsHost: readHost(environment.REPORTS_HOST),
    allowedOrigins,
    trustsProxy: readYes(environment, 'TRUST_PROXY'),
    environment,
  };
}
