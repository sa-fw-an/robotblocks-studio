import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { listTitles, OpenReportDialog, useAnnounceOnce, Welcome } from '@rbs/app';
import type { FindText, PluginOffer } from '@rbs/app';
import { UpdatePrompt } from '@rbs/app/storage';
import { findPluginsToOffer } from '@rbs/kernel';
import { catalog } from '../catalog';
import { useAppUpdate } from '../offline/app-update';
import { readPresetChoice } from '../presets/preset-choice';
import { DEFAULT_PRESET_ID } from '../presets/shipped-presets';
import type { AppParts } from './AppRoot';
import { listPresetCards } from './PluginsDialog';
import { answerWelcome } from './welcome-answer';

const CATALOG_INFOS = catalog.map((entry) => entry.info);

type NoticeProps = { parts: AppParts; findText: FindText };

// "This project uses Drums. Turn it on?" A plugin not in the catalog is not offered; its blocks stay placeholders (03 §11.4).
function usePluginOffer({ parts, findText }: NoticeProps): PluginOffer | undefined {
  const used = useSyncExternalStore(parts.offer.subscribe, parts.offer.read);
  const { base } = useSyncExternalStore(parts.pluginSet.subscribe, parts.pluginSet.read);
  const on = base.kernel.plugins.map(({ info }) => info.name);
  const { canTurnOn } = findPluginsToOffer(used, CATALOG_INFOS, on);
  if (canTurnOn.length === 0) return undefined;
  const state = { catalog: CATALOG_INFOS, on, usedByProject: used, findText };
  return {
    names: listTitles(state, canTurnOn),
    turnOn: () => {
      parts.pluginSet.turnOn(canTurnOn);
      parts.offer.dismiss();
    },
    dismiss: parts.offer.dismiss,
  };
}

// The open report names plugins by their titles, like "Phrase Maker", not "phrase-maker".
function OpenReportWithOffer({ parts, findText }: NoticeProps): ReactNode {
  const offer = usePluginOffer({ parts, findText });
  const state = { catalog: CATALOG_INFOS, on: [], usedByProject: [], findText };
  return (
    <OpenReportDialog
      report={parts.openReport}
      offer={offer}
      findText={findText}
      plugins={{
        title: (plugin) => listTitles(state, [plugin]),
        isInCatalog: (plugin) => CATALOG_INFOS.some((info) => info.name === plugin),
      }}
      announcer={parts.announcer}
    />
  );
}

// Shown until the user picks a preset or skips, once per user of this browser (09 §11.4).
function WelcomeNotice({ parts, findText }: NoticeProps): ReactNode {
  const values = useSyncExternalStore(parts.userSettings.subscribe, parts.userSettings.read);
  if (readPresetChoice(values).presetId !== undefined) return null;
  return (
    <Welcome
      presets={listPresetCards(findText)}
      findText={findText}
      choose={(presetId) => void answerWelcome(parts.pluginSet, presetId)}
      skip={() => {
        void parts.pluginSet.choosePreset(DEFAULT_PRESET_ID);
      }}
    />
  );
}

// The other-tab warning stays at the top of the window while it applies; the rest are dialogs (09 §10).
export function Notices({ parts, findText }: NoticeProps): ReactNode {
  const isOpenElsewhere = useSyncExternalStore(parts.otherTab.subscribe, parts.otherTab.read);
  const { status } = useSyncExternalStore(parts.run.subscribe, parts.run.read);
  const update = useAppUpdate();
  useAnnounceOnce(
    isOpenElsewhere,
    findText('storage.openInAnotherTab'),
    parts.announcer,
    'assertive',
  );
  // Stop the run and save any waiting change before the new version loads (10 §6.2).
  async function beforeReload(): Promise<void> {
    parts.pluginSet.read().base.engine.stop();
    await parts.storage.flush();
  }
  return (
    <>
      {isOpenElsewhere && <p className="rbs-notice">{findText('storage.openInAnotherTab')}</p>}
      <WelcomeNotice parts={parts} findText={findText} />
      <OpenReportWithOffer parts={parts} findText={findText} />
      <UpdatePrompt
        isUpdateReady={update.isUpdateReady}
        isFileMissing={update.isFileMissing}
        isRunning={status !== 'stopped'}
        findText={findText}
        announcer={parts.announcer}
        onReload={() => void update.reload(beforeReload)}
      />
    </>
  );
}
