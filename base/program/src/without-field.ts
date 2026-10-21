// Gives a copy without one field. Used instead of `delete record[key]`, which lint forbids.
export function withoutField<Value>(
  fields: Record<string, Value>,
  fieldName: string,
): Record<string, Value> {
  return Object.fromEntries(Object.entries(fields).filter(([name]) => name !== fieldName));
}
