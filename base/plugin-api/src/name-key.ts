// Simple lowercase, not locale-aware, so names match the same on every computer.
/** The rule for name slots: two names match when their keys match. Trims the ends, squashes each run of spaces (non-breaking ones too) to one, and lowercases. */
export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}
