/** Writes an error to the server's log, with where it happened, like `handleGetCommits`. */
export function logError(where: string, error: unknown): void {
  process.stderr.write(`[${where}] ${String(error)}\n`);
}
