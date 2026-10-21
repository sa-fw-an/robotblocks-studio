// Trim, then simple lowercase (not locale-aware), so names match the same on every computer (06 §6.2).
export function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

export function isSameName(first: string, second: string): boolean {
  return nameKey(first) === nameKey(second);
}
