import { useCallback, useEffect, useState } from 'react';
import { useCloseOnBack } from '@rbs/plugin-api';
import type { PluginGroup } from '@rbs/plugin-api';
import type { ToolStore } from '../tools/tool-store';
import { GENERAL_SECTION } from './setting-sections';

/** Where Settings opens: a section, and on the Plugins page, the group of plugins to scroll to. */
export type SettingsPlace = { section: string; group?: PluginGroup };

/** Whether Settings is open, and where. The window keeps it, so the gear and other buttons, like the tools list's or a plugin's, can open it. */
export function useSettingsDoor(store: ToolStore) {
  const [place, setPlace] = useState<SettingsPlace | undefined>(undefined);
  useEffect(
    () =>
      store.listenForSettings(() => {
        setPlace({ section: GENERAL_SECTION });
      }),
    [store],
  );
  const close = useCallback(() => {
    setPlace(undefined);
  }, []);
  useCloseOnBack(close, place !== undefined);
  return {
    place,
    open: (next: SettingsPlace) => {
      setPlace(next);
    },
    close,
  };
}

/** Settings' open state and the ways to open and close it. */
export type SettingsDoor = ReturnType<typeof useSettingsDoor>;
