import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { PluginsScreen } from '@rbs/app';
import type { FindText, PresetCard, ProjectSource } from '@rbs/app';
import { choosePlugins } from '@rbs/kernel';
import { catalog } from '../catalog';
import { SHIPPED_PRESETS } from '../presets/shipped-presets';
import { listPluginsUsedBy } from './plugin-offer';
import type { PluginSet } from './plugin-set';

const CATALOG_INFOS = catalog.map((entry) => entry.info);

/** The shipped presets as cards, with their words from the presets' text file (09 §5.1). */
export function listPresetCards(findText: FindText): PresetCard[] {
  return SHIPPED_PRESETS.map((preset) => ({
    id: preset.id,
    title: findText(`presets.${preset.id}.name`),
    about: findText(`presets.${preset.id}.about`),
  }));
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
      presets={listPresetCards(findText)}
      chosenPreset={preset.id}
      choosePreset={pluginSet.choosePreset}
      turnOn={pluginSet.turnOn}
      turnOff={pluginSet.turnOff}
      resetToPreset={pluginSet.resetToPreset}
      close={close}
    />
  );
}
