import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { fillWords, listTitles, OpenReportNotice, useAnnounceOnce, Welcome } from '@rbs/app';
import type { FindText } from '@rbs/app';
import { DialogBox } from '@rbs/plugin-api';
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
function PluginOfferQuestion({ parts, findText }: NoticeProps): ReactNode {
  const used = useSyncExternalStore(parts.offer.subscribe, parts.offer.read);
  const { base } = useSyncExternalStore(parts.pluginSet.subscribe, parts.pluginSet.read);
  const on = base.kernel.plugins.map(({ info }) => info.name);
  const { canTurnOn } = findPluginsToOffer(used, CATALOG_INFOS, on);
  if (canTurnOn.length === 0) return null;
  const state = { catalog: CATALOG_INFOS, on, usedByProject: used, findText };
  const names = listTitles(state, canTurnOn);
  return (
    <DialogBox
      role="alertdialog"
      title={findText('plugins.turnOnTitle')}
      confirm={{
        words: findText('plugins.turnOn'),
        press: () => {
          parts.pluginSet.turnOn(canTurnOn);
          parts.offer.dismiss();
        },
      }}
      cancel={{ words: findText('plugins.notNow'), press: parts.offer.dismiss }}
    >
      <p>{fillWords(findText('plugins.offer'), { names })}</p>
    </DialogBox>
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

// The other-tab warning and the update prompt stay at the top of the window while they apply (09 §10).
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
      <PluginOfferQuestion parts={parts} findText={findText} />
      <OpenReportNotice report={parts.openReport} findText={findText} announcer={parts.announcer} />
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
