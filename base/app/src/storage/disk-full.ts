/** True when a write failed because the browser's storage is full. */
export function isQuotaError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'QuotaExceededError';
}

/** Waits for a save, but a full disk doesn't reject: the save state tells it, and its notification offers a download. */
export async function unlessDiskFull(saving: Promise<void>): Promise<void> {
  try {
    await saving;
  } catch (error) {
    if (!isQuotaError(error)) throw error;
  }
}
