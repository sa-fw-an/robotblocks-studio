// This plugin's text key for each error the server gives, and for a project that doesn't open. Any other is `noAnswer`.
const PROBLEM_KEYS: Readonly<Record<string, string>> = {
  'no-room': 'problems.noRoom',
  'cant-open': 'problems.cantOpen',
  'room-full': 'problems.roomFull',
  'door-full': 'problems.doorFull',
  'server-full': 'problems.serverFull',
  'too-big': 'problems.tooBig',
  'too-many': 'problems.tooMany',
  'wrong-password': 'problems.wrongPassword',
  'not-host': 'problems.notHost',
};

/** The text key that tells a person about a server error. */
export function problemKey(error: string): string {
  return PROBLEM_KEYS[error] ?? 'problems.noAnswer';
}
