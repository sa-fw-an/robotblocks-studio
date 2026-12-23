// A git error repeats what a stranger sent, like a commit message, so it is cut and kept to one line.
const MOST_LOG_CHARS = 300;
const CONTROL_LETTERS = /\p{Cc}+/gu;

/** Writes an error to the server's log, with where it happened, like `handleGetCommits`. */
export function logError(where: string, error: unknown): void {
  const words = String(error).replace(CONTROL_LETTERS, ' ').slice(0, MOST_LOG_CHARS);
  process.stderr.write(`[${where}] ${words}\n`);
}
