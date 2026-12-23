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

/** The plugin set now: the preset, the user's changes on top, and the base built for them. */
export type PluginSetView = { base: Base; preset: Preset; changes: PresetChanges };

/** Holds the plugin set, stores each change of it, and rebuilds the base for it. */
export type PluginSet = {
  read: () => PluginSetView;
  /** Calls `listener` after every rebuild. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  /** Switches preset. The user's changes stay on top of the new one. Settles once the app is built for it. */
  choosePreset: (id: string) => Promise<void>;
  /** Settles once no rebuild is going, whether the last one worked or not. */
  whenBuilt: () => Promise<void>;
  /** Turns these plugins on, as the user's own change; their needs come with them. */
  turnOn: (plugins: readonly string[]) => void;
  /** Turns these plugins off, as the user's own change. */
  turnOff: (plugins: readonly string[]) => void;
  /** Clears the user's changes. */
  resetToPreset: () => void;
  /** Switches to a preset opened from a file, keeps it in browser storage, and clears the user's changes. */
  openPreset: (preset: Preset) => void;
};

type PluginSetParts = {
  first: PluginSetView;
  userSettings: UserSettings;
  // The second step of a rebuild: finish the edit in progress, and save any waiting change first.
  beforeRebuild: () => Promise<void>;
  // Keeps the new set's plugin files for offline use.
  afterRebuild: () => void;
};

type Wanted = Omit<PluginSetView, 'base'>;

type SetState = {
  view: PluginSetView;
  wanted: Wanted;
  isRebuilding: boolean;
  // Settles once the set is built for what was wanted last.
  building: Promise<void>;
  listeners: Set<() => void>;
};

function isBuiltFor(view: PluginSetView, wanted: Wanted): boolean {
  return view.preset === wanted.preset && view.changes === wanted.changes;
}

// A change during a rebuild waits, and quick changes share one rebuild.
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

function want(state: SetState, parts: PluginSetParts, wanted: Wanted): Promise<void> {
  state.wanted = wanted;
  void parts.userSettings.change(PRESET_KEY, wanted.preset.id);
  void parts.userSettings.change(PRESET_CHANGES_KEY, wanted.changes);
  // A rebuild already going builds this too, as it loops until the last wish is built.
  if (!state.isRebuilding) state.building = rebuildUntilBuilt(state, parts);
  return state.building;
}

// A student gets the teacher's set exactly, so the user's changes are cleared.
// A preset opened again from a file replaces the one with its id.
function openFromFile(state: SetState, parts: PluginSetParts, preset: Preset): void {
  const { userSettings } = parts;
  const others = readCustomPresets(userSettings.read()).filter((kept) => kept.id !== preset.id);
  void userSettings.change(CUSTOM_PRESETS_KEY, [...others, preset].map(presetFileData));
  void want(state, parts, { preset, changes: { pluginsOn: [], pluginsOff: [] } });
}

function makeState(first: PluginSetView): SetState {
  const wanted = { preset: first.preset, changes: first.changes };
  return {
    view: first,
    wanted,
    isRebuilding: false,
    building: Promise.resolve(),
    listeners: new Set(),
  };
}

/** Makes the plugin set. Each change builds on the last one wanted, so quick toggles are all kept. */
export function makePluginSet(parts: PluginSetParts): PluginSet {
  const state = makeState(parts.first);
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
      return want(state, parts, { preset, changes: state.wanted.changes });
    },
    // A rebuild stopped by a failed save leaves the old base, which can still play. Whoever asked for the rebuild hears why.
    whenBuilt: async () => {
      await Promise.allSettled([state.building]);
    },
    turnOn: (plugins) => {
      const wanted = state.wanted;
      void want(state, parts, {
        ...wanted,
        changes: turnPluginsOn(wanted.preset, wanted.changes, plugins),
      });
    },
    turnOff: (plugins) => {
      void want(state, parts, {
        ...state.wanted,
        changes: turnPluginsOff(state.wanted.changes, plugins),
      });
    },
    resetToPreset: () => {
      void want(state, parts, { ...state.wanted, changes: { pluginsOn: [], pluginsOff: [] } });
    },
    openPreset: (preset) => {
      openFromFile(state, parts, preset);
    },
  };
}
