const DEFAULT_PORT = 8787;
const HIGHEST_PORT = 65535;
// The dev app and the built app's preview, as Vite serves them.
const DEFAULT_ORIGINS = 'http://localhost:5173,http://localhost:4173';

/** The environment variables, as Node reads them from `server/.env` and the shell. */
export type Environment = Readonly<Record<string, string | undefined>>;

/** What the server needs to start. Each feature reads its own variables from `environment`. */
export type Config = {
  port: number;
  allowedOrigins: string[];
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

/** Reads the server's settings from the environment, with a default for each one left out. */
export function readConfig(environment: Environment): Config {
  return {
    port: readPort(environment.PORT),
    allowedOrigins: readOrigins(environment.ALLOWED_ORIGINS),
    environment,
  };
}
