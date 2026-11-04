import { useState } from 'react';
import type { ReactNode } from 'react';
import { IconButton } from '@rbs/plugin-api';
import type { AppWindowProps } from './AppWindow';
import { listBaseSettings } from './base-settings';
import { ProjectActions } from './ProjectActions';
import { listSettingSections } from './setting-sections';
import { SettingsScreen } from './SettingsScreen';

// The settings screen lists the App's own sections, then one per plugin (09 §12).
function Settings(props: AppWindowProps & { close: () => void }): ReactNode {
  const { kernel } = props;
  const sections = listSettingSections(
    listBaseSettings(Object.keys(props.languages)),
    kernel.registry.settings,
    kernel.plugins,
    props.findText,
  );
  const projectActions = (
    <ProjectActions
      storage={props.projectStorage}
      findText={props.findText}
      announcer={props.announcer}
      examples={props.examples}
      openPlugins={props.openPlugins}
      closeSettings={props.close}
      exportParts={{
        kernel,
        readProject: () => props.project.read(),
        lastSeed: () => props.run.read().seed,
        whileExporting: (work) => props.run.whileExporting(work),
        blocksPicture: props.blocksPicture,
        playerPage: props.playerPage,
      }}
      plugins={kernel.plugins.map((plugin) => plugin.info)}
      openTool={(tool) => {
        props.toolStore.open(tool);
      }}
      presets={props.presets}
      mergeSpot={props.mergeSpot}
      installOffer={props.installOffer}
      notifications={props.notifications}
      openReport={props.openReport}
    />
  );
  return <SettingsScreen {...props} sections={sections} projectActions={projectActions} />;
}

/** The gear button and the screen it opens, with the project actions as its first section (09 §5, §12). */
export function SettingsButton(props: AppWindowProps): ReactNode {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <IconButton
        icon="settings"
        label={props.findText('window.openSettings')}
        onClick={() => {
          setIsOpen(true);
        }}
      />
      {isOpen && (
        <Settings
          {...props}
          close={() => {
            setIsOpen(false);
          }}
        />
      )}
    </>
  );
}
