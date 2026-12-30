/** This app can't open the room's project. The room goes on, and another version of the app may open it. */
export const CANT_OPEN = 'problems.cantOpen';

/** Whether the server refused this app's pass, so it must join the room as someone new. */
export function isPassRefused(error: string): boolean {
  return error === 'pass-ended' || error === 'password-needed';
}

// This plugin's text key for each error the server gives, and for a project that doesn't open. Any other is `noAnswer`.
const PROBLEM_KEYS: Readonly<Record<string, string>> = {
  'no-room': 'problems.noRoom',
  'cant-open': CANT_OPEN,
  'room-full': 'problems.roomFull',
  'door-full': 'problems.doorFull',
  'server-full': 'problems.serverFull',
  busy: 'problems.serverFull',
  'too-big': 'problems.tooBig',
  'too-many': 'problems.tooMany',
  'wrong-password': 'problems.wrongPassword',
  'not-host': 'problems.notHost',
  'pass-ended': 'problems.passEnded',
};

/** The text key that tells a person about a server error. */
export function problemKey(error: string): string {
  return PROBLEM_KEYS[error] ?? 'problems.noAnswer';
}
