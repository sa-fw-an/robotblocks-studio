import { nameKey } from '@rbs/plugin-api';

export function isSameName(first: string, second: string): boolean {
  return nameKey(first) === nameKey(second);
}
