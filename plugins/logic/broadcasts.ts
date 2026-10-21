import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, SlotDefinition } from '@rbs/plugin-api';
import { isSameName } from './names';

// A broadcast is a trigger, not a plugin message: the program talking to itself (06 §6.4).
export const BROADCAST_TRIGGER = 'logic.broadcast';

export const BROADCAST_NAME_SLOT = {
  type: 'name',
  default: 'go',
  options: { kind: 'logic.broadcast' },
} satisfies SlotDefinition;

export function isBroadcastNamed(data: PlainValue, name: string): boolean {
  if (!isPlainObject(data)) return false;
  return typeof data.name === 'string' && isSameName(data.name, name);
}
