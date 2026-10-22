import type { Kernel } from '@rbs/kernel';
import { useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import type { AppStorage } from '../storage';
import { listBaseSettings, readBaseSettings } from './base-settings';
import type { BaseSettingValues } from './base-settings';
import { useDrawingFrames } from './due-visuals';
import type { DrawingEngine } from './due-visuals';
import { listPieces } from './piece-order';
import type { PieceParts } from './PieceView';
import type { RunEngine, RunSource } from './run-source';
import { listSettingSections } from './setting-sections';
import { SettingsScreen } from './SettingsScreen';
import { StatusBar } from './StatusBar';
import { Toolbar } from './Toolbar';
import { useMediaQuery } from './use-media-query';
import type { UserSettings } from './user-settings';
import { useWindowKeys } from './use-window-keys';
import { useWindowLook } from './use-window-look';
import { WindowMiddle } from './WindowMiddle';
import './window.css';
import './look.css';

// Phones get a full layout in Step 4; until then the app opens with a message (09 §4).
const PHONE_WIDTH_QUERY = '(max-width: 599px)';

/** Everything the join hands the window: the base's parts, the words, and the editor's views. */
export type AppWindowProps = {
  kernel: Pick<Kernel, 'registry' | 'apiFor' | 'plugins'>;
  // The run controls drive it, and the window shows its booked drawings on every screen frame (07 §5).
  engine: RunEngine & DrawingEngine;
  run: RunSource;
  project: ProjectSource;
  storage: AppStorage;
  userSettings: UserSettings;
  findText: FindText;
  // Each language the base has words for, by code, with its name in that language (09 §9.1).
  languages: Readonly<Record<string, string>>;
  // The app's one screen-reader voice (09 §13.1).
  announcer: Announcer;
  // The app menu (New, Open, Save…), the save state under the title, the palette bar and the workspace come from other App parts.
  menu: ReactNode;
  saveStatus: ReactNode;
  // Warnings that stay while they apply, like an update or the project open in another tab (09 §10).
  notices: ReactNode;
  palettes: ReactNode;
  workspace: ReactNode;
};

function SkipLinks({ findText, hasStage }: { findText: FindText; hasStage: boolean }): ReactNode {
  return (
    <div className="rbs-skip-links">
      <a href="#rbs-workspace">{findText('window.skipToBlocks')}</a>
      {hasStage && <a href="#rbs-stage">{findText('window.skipToStage')}</a>}
      <a href="#run-controls">{findText('window.skipToRunControls')}</a>
    </div>
  );
}

// Reads the App's own settings and puts the theme, text size and language on the page.
function useBaseSettings(props: AppWindowProps): BaseSettingValues {
  const { userSettings, kernel, findText, languages } = props;
  const userValues = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const settings = readBaseSettings(userValues, Object.keys(languages));
  useWindowLook({
    themeChoice: settings.theme,
    textSize: settings.textSize,
    colorDefaults: kernel.registry.colors,
    language: settings.language,
    direction: findText('window.direction'),
  });
  return settings;
}

// The settings screen lists the App's own sections, then one per plugin (09 §12).
function Settings(props: AppWindowProps & { close: () => void }): ReactNode {
  const { kernel } = props;
  const sections = listSettingSections(
    listBaseSettings(Object.keys(props.languages)),
    kernel.registry.settings,
    kernel.plugins,
  );
  return <SettingsScreen {...props} sections={sections} />;
}

/** The whole window: its nine named spaces, filled by the base, the editor and the plugins' pieces (09 §3). */
export function AppWindow(props: AppWindowProps): ReactNode {
  const { kernel, findText } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const isPhone = useMediaQuery(PHONE_WIDTH_QUERY);
  const settings = useBaseSettings(props);
  useWindowKeys(rootRef, props);
  useDrawingFrames(props.engine);
  const parts: PieceParts = { kernel, findText };

  return (
    <div ref={rootRef} className="rbs-window">
      <SkipLinks findText={findText} hasStage={listPieces(kernel.registry, 'stage').length > 0} />
      {isPhone && <p className="rbs-phone-message">{findText('window.phoneMessage')}</p>}
      {props.notices}
      <Toolbar
        {...props}
        slowSeconds={settings.slowSpeed}
        registry={kernel.registry}
        parts={parts}
        openSettings={() => {
          setIsSettingsOpen(true);
        }}
      />
      <WindowMiddle {...props} registry={kernel.registry} parts={parts} />
      <StatusBar {...props} pieces={listPieces(kernel.registry, 'status.bar')} parts={parts} />
      {isSettingsOpen && (
        <Settings
          {...props}
          close={() => {
            setIsSettingsOpen(false);
          }}
        />
      )}
    </div>
  );
}
