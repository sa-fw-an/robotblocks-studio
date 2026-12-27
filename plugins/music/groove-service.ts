import type { Change, PluginApi, SettingDefinition, ThreadStartCtx } from '@rbs/plugin-api';
import { savedGroove } from './groove';
import musicMemory from './memory';
import type { MusicSharedMemory } from './memory';
import info from './plugin';
import type { Groove, MusicGrooveService } from './services';
import { HUMAN_TOUCH_SETTING, SWING_SETTING } from './settings';

/** The `music.groove` service, and how the plugin tells it which program plays. */
export type MusicGroove = MusicGrooveService & { threadStarted(ctx: ThreadStartCtx): void };

function settingChange(api: PluginApi, setting: SettingDefinition, after: number): Change[] {
  if (api.settings.read(setting) === after) return [];
  const before = api.program.read().settings[info.name]?.[setting.name];
  return [{ kind: 'setSetting', plugin: info.name, setting: setting.name, before, after }];
}

function saveGroove(api: PluginApi, groove: Groove): void {
  const changes = [
    ...settingChange(api, SWING_SETTING, groove.swing),
    ...settingChange(api, HUMAN_TOUCH_SETTING, groove.humanTouch),
  ];
  if (changes.length === 0) return;
  api.program.apply({ label: 'music.groove.change', source: 'user', changes, focus: [] });
}

/** Makes the `music.groove` service. */
export function makeGrooveService(api: PluginApi): MusicGroove {
  let playing: MusicSharedMemory | undefined;
  const drag = (groove: Groove | null): void => {
    if (playing !== undefined) playing.draggedGroove = groove;
  };
  return {
    threadStarted(ctx) {
      // An export has its own memory, and a drag must not reach it.
      if (api.engine.isRendering()) return;
      const shared = ctx.sharedMemory(musicMemory);
      if (shared === playing) return;
      // A loop's next pass has its own memory too, and the slider may still be held.
      shared.draggedGroove = playing?.draggedGroove ?? null;
      playing = shared;
    },
    read: () => savedGroove(api.settings),
    drag,
    cancelDrag() {
      drag(null);
    },
    save(groove) {
      saveGroove(api, groove);
      drag(null);
    },
  };
}
