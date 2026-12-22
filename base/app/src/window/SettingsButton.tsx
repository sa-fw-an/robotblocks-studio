import type { ReactNode } from 'react';
import { IconButton, pluginOfName } from '@rbs/plugin-api';
import type { AppWindowProps } from './app-window-props';
import { listBaseSettings } from './base-settings';
import { GENERAL_SECTION, listSettingSections } from './setting-sections';
import type { SettingsDoor, SettingsPlace } from './settings-door';
import { SettingsScreen } from './SettingsScreen';

type SettingsProps = AppWindowProps & { place: SettingsPlace; close: () => void };

// The settings screen lists the App's own sections, then one per plugin.
function Settings(props: SettingsProps): ReactNode {
  const { kernel } = props;
  const sections = listSettingSections(
    listBaseSettings(Object.keys(props.languages)),
    kernel.registry.settings,
    kernel.plugins,
    props.findText,
  );
  const valueOptions = (fullName: string) => {
    const definition = kernel.registry.settings.get(fullName);
    if (definition?.type !== 'text' || definition.pickFrom === undefined) return undefined;
    return definition.pickFrom(kernel.apiFor(pluginOfName(fullName)));
  };
  return <SettingsScreen {...props} sections={sections} valueOptions={valueOptions} />;
}

/** The gear button, and the settings screen wherever it was opened from. The gear opens it at General. */
export function SettingsButton(props: AppWindowProps & { door: SettingsDoor }): ReactNode {
  const { door } = props;
  return (
    <>
      <IconButton
        icon="settings"
        label={props.findText('window.openSettings')}
        onClick={() => {
          door.open({ section: GENERAL_SECTION });
        }}
        hasWords
      />
      {door.place !== undefined && <Settings {...props} place={door.place} close={door.close} />}
    </>
  );
}
