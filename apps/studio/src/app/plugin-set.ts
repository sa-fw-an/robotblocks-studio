import { choosePlugins, presetFileData, turnPluginsOff, turnPluginsOn } from '@rbs/kernel';
import type { Preset, PresetChanges } from '@rbs/kernel';
import type { UserSettings } from '@rbs/app';
import {
  CUSTOM_PRESETS_KEY,
  PRESET_CHANGES_KEY,
  PRESET_KEY,
  readCustomPresets,
} from '../presets/preset-choice';
import { findPreset } from '../presets/shipped-presets';
import type { Base } from '../start-base';

/** The plugin set now: the preset, the user's changes on top, and the base built for them (03 §11). */
export type PluginSetView = { base: Base; preset: Preset; changes: PresetChanges };

/** Holds the plugin set, stores each change of it, and rebuilds the base for it (03 §11.2, §11.3). */
export type PluginSet = {
  read: () => PluginSetView;
  /** Calls `listener` after every rebuild. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  /** Switches preset. The user's changes stay on top of the new one (03 §11.3). */
  choosePreset: (id: string) => void;
  /** Turns these plugins on, as the user's own change; their needs come with them (03 §11.1). */
  turnOn: (plugins: readonly string[]) => void;
  /** Turns these plugins off, as the user's own change (03 §11.1). */
  turnOff: (plugins: readonly string[]) => void;
  /** Clears the user's changes (03 §11.3). */
  resetToPreset: () => void;
  /** Switches to a preset opened from a file, keeps it in browser storage, and clears the user's changes (03 §11.5). */
  openPreset: (preset: Preset) => void;
};

type PluginSetParts = {
  first: PluginSetView;
  userSettings: UserSettings;
  // Step 2 of 03 §11.2, and saving any waiting change first (10 §7.2).
  beforeRebuild: () => Promise<void>;
  // Keeps the new set's plugin files for offline use (10 §5.2).
  afterRebuild: () => void;
};

type Wanted = Omit<PluginSetView, 'base'>;

type SetState = {
  view: PluginSetView;
  wanted: Wanted;
  isRebuilding: boolean;
  listeners: Set<() => void>;
};

function isBuiltFor(view: PluginSetView, wanted: Wanted): boolean {
  return view.preset === wanted.preset && view.changes === wanted.changes;
}

// A change during a rebuild waits, and quick changes share one rebuild (03 §11.2, §15).
async function rebuildUntilBuilt(state: SetState, parts: PluginSetParts): Promise<void> {
  state.isRebuilding = true;
  try {
    while (!isBuiltFor(state.view, state.wanted)) {
      const target = state.wanted;
      await parts.beforeRebuild();
      const chosen = choosePlugins(target.preset, target.changes);
      const base = await state.view.base.rebuild({
        chosen,
        presetSettings: target.preset.settings,
      });
      state.view = { ...target, base };
      for (const listener of state.listeners) listener();
    }
  } finally {
    state.isRebuilding = false;
  }
  parts.afterRebuild();
}

function want(state: SetState, parts: PluginSetParts, wanted: Wanted): void {
  state.wanted = wanted;
  void parts.userSettings.change(PRESET_KEY, wanted.preset.id);
  void parts.userSettings.change(PRESET_CHANGES_KEY, wanted.changes);
  if (!state.isRebuilding) void rebuildUntilBuilt(state, parts);
}

// A student gets the teacher's set exactly, so the user's changes are cleared (03 §11.5).
// A preset opened again from a file replaces the one with its id.
function openFromFile(state: SetState, parts: PluginSetParts, preset: Preset): void {
  const { userSettings } = parts;
  const others = readCustomPresets(userSettings.read()).filter((kept) => kept.id !== preset.id);
  void userSettings.change(CUSTOM_PRESETS_KEY, [...others, preset].map(presetFileData));
  want(state, parts, { preset, changes: { pluginsOn: [], pluginsOff: [] } });
}

/** Makes the plugin set. Each change builds on the last one wanted, so quick toggles are all kept. */
export function makePluginSet(parts: PluginSetParts): PluginSet {
  const { first } = parts;
  const wanted = { preset: first.preset, changes: first.changes };
  const state: SetState = { view: first, wanted, isRebuilding: false, listeners: new Set() };
  return {
    read: () => state.view,
    subscribe(listener) {
      state.listeners.add(listener);
      return () => {
        state.listeners.delete(listener);
      };
    },
    choosePreset: (id) => {
      const preset = findPreset(id, readCustomPresets(parts.userSettings.read()));
      want(state, parts, { preset, changes: state.wanted.changes });
    },
    turnOn: (plugins) => {
      const wanted = state.wanted;
      want(state, parts, {
        ...wanted,
        changes: turnPluginsOn(wanted.preset, wanted.changes, plugins),
      });
    },
    turnOff: (plugins) => {
      want(state, parts, {
        ...state.wanted,
        changes: turnPluginsOff(state.wanted.changes, plugins),
      });
    },
    resetToPreset: () => {
      want(state, parts, { ...state.wanted, changes: { pluginsOn: [], pluginsOff: [] } });
    },
    openPreset: (preset) => {
      openFromFile(state, parts, preset);
    },
  };
}
