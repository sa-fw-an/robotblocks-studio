import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { PluginsScreen, useHiddenPlugins } from '@rbs/app';
import type { FindText, PresetActions, PresetCard, SettingsLinks } from '@rbs/app';
import { choosePlugins } from '@rbs/kernel';
import type { Preset } from '@rbs/kernel';
import { catalog } from '../catalog';
import { SHIPPED_PRESETS } from '../presets/shipped-presets';
import type { AppParts } from './AppRoot';
import { listPluginsUsedBy } from './plugin-offer';
import { turnOffPlugins } from './plugin-switches';

/** Every plugin the app ships, on or off. */
export const CATALOG_INFOS = catalog.map((entry) => entry.info);

// The icon each shipped preset's card shows in the welcome.
const PRESET_ICONS: Record<string, string> = {
  starter: 'blocks',
  music: 'quaver',
  art: 'pen',
  studio: 'tool',
};

/** The shipped presets as cards, with their words from the presets' text file. */
export function listPresetCards(findText: FindText): PresetCard[] {
  return SHIPPED_PRESETS.map((preset) => ({
    id: preset.id,
    title: findText(`presets.${preset.id}.name`),
    about: findText(`presets.${preset.id}.about`),
    icon: PRESET_ICONS[preset.id],
  }));
}

// A preset opened from a file shows as one more card, with the name its teacher gave it.
function listCardsWith(chosen: Preset, findText: FindText): PresetCard[] {
  const cards = listPresetCards(findText);
  if (cards.some((card) => card.id === chosen.id)) return cards;
  return [...cards, { id: chosen.id, title: chosen.name, about: findText('presets.custom.about') }];
}

type PluginsSettingsProps = {
  parts: Pick<AppParts, 'pluginSet' | 'source' | 'serverConnector' | 'offer'>;
  findText: FindText;
  presetFiles: PresetActions;
  links: SettingsLinks;
};

/** Settings' Plugins page, joined to the plugin set: every change is stored and rebuilds the app. */
export function PluginsSettings(props: PluginsSettingsProps): ReactNode {
  const { findText } = props;
  const { pluginSet, source, serverConnector } = props.parts;
  const { base, preset, changes } = useSyncExternalStore(pluginSet.subscribe, pluginSet.read);
  return (
    <PluginsScreen
      catalog={CATALOG_INFOS}
      on={base.kernel.plugins.map(({ info }) => info.name)}
      chosen={choosePlugins(preset, changes)}
      usedByProject={listPluginsUsedBy(source.read())}
      hiddenPlugins={useHiddenPlugins(CATALOG_INFOS, serverConnector)}
      findText={findText}
      presets={listCardsWith(preset, findText)}
      chosenPreset={preset.id}
      choosePreset={(presetId) => void pluginSet.choosePreset(presetId)}
      turnOn={pluginSet.turnOn}
      turnOff={(plugins) => {
        turnOffPlugins(props.parts, plugins);
      }}
      resetToPreset={pluginSet.resetToPreset}
      presetFiles={props.presetFiles}
      {...props.links}
    />
  );
}
