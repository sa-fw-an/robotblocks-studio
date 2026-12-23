const DEFAULT_PORT = 8787;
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
  // Behind a proxy every call comes from the proxy's address; then the caller's own is in X-Forwarded-For.
  trustsProxy: boolean;
  environment: Environment;
};

function readPort(text: string | undefined): number {
  if (text === undefined || text === '') return DEFAULT_PORT;
  const port = Number(text);
  if (!Number.isInteger(port) || port < 1 || port > HIGHEST_PORT) {
    throw new Error(`PORT must be a whole number from 1 to ${HIGHEST_PORT}, not "${text}"`);
  }
  return port;
}

function readOrigins(text: string | undefined): string[] {
  const list = text === undefined || text === '' ? DEFAULT_ORIGINS : text;
  return list
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '');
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

/** Reads the server's settings from the environment, with a default for each one left out. */
export function readConfig(environment: Environment): Config {
  return {
    port: readPort(environment.PORT),
    host:
      environment.HOST === undefined || environment.HOST === '' ? DEFAULT_HOST : environment.HOST,
    allowedOrigins: readOrigins(environment.ALLOWED_ORIGINS),
    trustsProxy: environment.TRUST_PROXY === 'yes',
    environment,
  };
}
