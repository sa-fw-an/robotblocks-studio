// Trim, squash each run of spaces (non-breaking ones too) to one, then simple lowercase (not
// locale-aware), so names match the same on every computer.
export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isSameName(first: string, second: string): boolean {
  return nameKey(first) === nameKey(second);
}
