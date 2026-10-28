import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { PluginsScreen } from '@rbs/app';
import type { FindText, PresetCard, ProjectSource } from '@rbs/app';
import { choosePlugins } from '@rbs/kernel';
import type { Preset } from '@rbs/kernel';
import { catalog } from '../catalog';
import { SHIPPED_PRESETS } from '../presets/shipped-presets';
import { listPluginsUsedBy } from './plugin-offer';
import type { PluginSet } from './plugin-set';

const CATALOG_INFOS = catalog.map((entry) => entry.info);

// The icon each shipped preset's card shows in the welcome.
const PRESET_ICONS: Record<string, string> = {
  starter: 'blocks',
  music: 'quaver',
  art: 'pen',
  studio: 'tool',
};

/** The shipped presets as cards, with their words from the presets' text file (09 §5.1). */
export function listPresetCards(findText: FindText): PresetCard[] {
  return SHIPPED_PRESETS.map((preset) => ({
    id: preset.id,
    title: findText(`presets.${preset.id}.name`),
    about: findText(`presets.${preset.id}.about`),
    icon: PRESET_ICONS[preset.id],
  }));
}

// A preset opened from a file shows as one more card, with the name its teacher gave it (03 §11.5).
function listCardsWith(chosen: Preset, findText: FindText): PresetCard[] {
  const cards = listPresetCards(findText);
  if (cards.some((card) => card.id === chosen.id)) return cards;
  return [...cards, { id: chosen.id, title: chosen.name, about: findText('presets.custom.about') }];
}

type PluginsDialogProps = {
  pluginSet: PluginSet;
  project: ProjectSource;
  findText: FindText;
  close: () => void;
};

/** The Plugins and presets screen, joined to the plugin set: every change is stored and rebuilds the app (03 §11). */
export function PluginsDialog({
  pluginSet,
  project,
  findText,
  close,
}: PluginsDialogProps): ReactNode {
  const { base, preset, changes } = useSyncExternalStore(pluginSet.subscribe, pluginSet.read);
  return (
    <PluginsScreen
      catalog={CATALOG_INFOS}
      on={base.kernel.plugins.map(({ info }) => info.name)}
      chosen={choosePlugins(preset, changes)}
      usedByProject={listPluginsUsedBy(project.read())}
      findText={findText}
      presets={listCardsWith(preset, findText)}
      chosenPreset={preset.id}
      choosePreset={(presetId) => void pluginSet.choosePreset(presetId)}
      turnOn={pluginSet.turnOn}
      turnOff={pluginSet.turnOff}
      resetToPreset={pluginSet.resetToPreset}
      close={close}
    />
  );
}
