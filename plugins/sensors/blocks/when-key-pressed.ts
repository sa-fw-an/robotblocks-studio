import { defineBlock, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';

// Empty means any key. Letters match either case, so `a` also runs for `A`.
function isKeyNamed(data: PlainValue, key: string): boolean {
  if (key === '') return true;
  if (!isPlainObject(data) || typeof data.key !== 'string') return false;
  return data.key.toLowerCase() === key.toLowerCase();
}

export default defineBlock({
  name: 'when-key-pressed',
  palette: 'sensors',
  readsKeys: true,
  shape: 'start',
  slots: { key: { type: 'text', default: '' } },
  trigger: { on: 'sensors.keyPressed', matches: (slots, data) => isKeyNamed(data, slots.key) },
});
