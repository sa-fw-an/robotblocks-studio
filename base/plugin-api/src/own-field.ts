/** The value kept under a name that may come from a file. A plain look-up also finds what every object has, like `constructor`. */
export function ownField<Value>(
  fields: Readonly<Record<string, Value>> | undefined,
  name: string,
): Value | undefined {
  return fields !== undefined && Object.hasOwn(fields, name) ? fields[name] : undefined;
}
