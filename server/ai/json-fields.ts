/** One field of a value read from JSON, or undefined when the value is not an object or lacks it. */
export function fieldOf(value: unknown, name: string): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  if (!Object.hasOwn(value, name)) return undefined;
  // Read from outside: checked just above to be an object that has this field.
  return (value as Record<string, unknown>)[name];
}
