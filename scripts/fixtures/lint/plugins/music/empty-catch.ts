export function readSafely(read: () => number): number {
  try {
    return read();
  } catch {}
  return 0;
}
