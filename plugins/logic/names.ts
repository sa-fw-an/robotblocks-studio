// Trim, then simple lowercase (not locale-aware), so names match the same on every computer.
export function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

export function isSameName(first: string, second: string): boolean {
  return nameKey(first) === nameKey(second);
}
