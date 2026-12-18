import { useState } from 'react';
import type { PluginGroup } from '@rbs/plugin-api';

/** Where Settings opens: a section, and on the Plugins page, the group of plugins to scroll to. */
export type SettingsPlace = { section: string; group?: PluginGroup };

/** Whether Settings is open, and where. The window keeps it, so the gear and other buttons, like the tools list's, can open it. */
export function useSettingsDoor() {
  const [place, setPlace] = useState<SettingsPlace | undefined>(undefined);
  return {
    place,
    open: (next: SettingsPlace) => {
      setPlace(next);
    },
    close: () => {
      setPlace(undefined);
    },
  };
}

/** Settings' open state and the ways to open and close it. */
export type SettingsDoor = ReturnType<typeof useSettingsDoor>;
