import { pluginOfName } from '@rbs/plugin-api';
import type { ShortcutDefinition } from '@rbs/plugin-api';
import { isBaseAltKey, isTyping } from './window-keys';
import type { KeyPress } from './window-keys';

/** Where a shortcut's key sits, like `KeyE`, and whether Shift is held with Alt. */
type ShortcutPlace = { code: string; isShift: boolean };

/** A plugin shortcut that works: its full name, like `stage.erase`, and its definition. */
export type UsableShortcut = { fullName: string; plugin: string; shortcut: ShortcutDefinition };

const KEYS_PATTERN = /^Alt\+(Shift\+)?([A-Z0-9])$/;

/** Where a shortcut's keys sit, or undefined for keys not written as Alt and one letter or digit. */
export function readShortcutPlace(keys: string): ShortcutPlace | undefined {
  const found = KEYS_PATTERN.exec(keys);
  const key = found?.[2];
  if (found === null || key === undefined) return undefined;
  const code = /[0-9]/.test(key) ? `Digit${key}` : `Key${key}`;
  return { code, isShift: found[1] !== undefined };
}

function placeName(place: ShortcutPlace): string {
  return `${place.code}${place.isShift ? '+Shift' : ''}`;
}

/** The plugins' shortcuts that work, in load order: badly written keys, the base's keys and a key given again are left out. */
export function listUsableShortcuts(
  shortcuts: ReadonlyMap<string, ShortcutDefinition>,
): UsableShortcut[] {
  const taken = new Set<string>();
  const usable: UsableShortcut[] = [];
  for (const [fullName, shortcut] of shortcuts) {
    const place = readShortcutPlace(shortcut.keys);
    if (place === undefined || isBaseAltKey(place.code) || taken.has(placeName(place))) continue;
    taken.add(placeName(place));
    usable.push({ fullName, plugin: pluginOfName(fullName), shortcut });
  }
  return usable;
}

/** The plugin shortcut a key press asks for, if any. Only Alt presses made while not typing count. */
export function findPluginShortcut(
  press: KeyPress,
  shortcuts: ReadonlyMap<string, ShortcutDefinition>,
): UsableShortcut | undefined {
  if (press.defaultPrevented || !press.altKey || press.ctrlKey || press.metaKey) return undefined;
  if (isTyping(press.target)) return undefined;
  return listUsableShortcuts(shortcuts).find((usable) => {
    const place = readShortcutPlace(usable.shortcut.keys);
    return place?.code === press.code && place.isShift === press.shiftKey;
  });
}
