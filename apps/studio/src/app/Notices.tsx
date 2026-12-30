import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import {
  INTRO_SEEN_KEY,
  Intro,
  listTitles,
  OpenReportDialog,
  useAnnounceOnce,
  Welcome,
} from '@rbs/app';
import type { FindText, PluginOffer, PresetCard } from '@rbs/app';
import { MissingPartsPrompt, UpdatePrompt } from '@rbs/app/storage';
import { findPluginsToOffer } from '@rbs/kernel';
import { useAppUpdate } from '../offline/app-update';
import { findPresetLook } from '../presets/preset-looks';
import { DEFAULT_PRESET_ID } from '../presets/shipped-presets';
import type { AppParts } from './AppRoot';
import { CATALOG_INFOS, listPresetCards } from './PluginsSettings';
import { findStartScreen } from './start-flow';
import { answerWelcome } from './welcome-answer';

type NoticeProps = { parts: AppParts; findText: FindText };
type NoticesProps = NoticeProps & { isLinkVisit: boolean };

// "This project uses Drums. Turn it on?" A plugin not in the catalog is not offered; its blocks stay placeholders.
function usePluginOffer({ parts, findText }: NoticeProps): PluginOffer | undefined {
  const used = useSyncExternalStore(parts.offer.subscribe, parts.offer.read);
  const { base } = useSyncExternalStore(parts.pluginSet.subscribe, parts.pluginSet.read);
  // One that didn't download is on already, and the missing parts prompt tells of it.
  const lost = base.kernel.turnedOff.filter(({ reason }) => reason === 'notDownloaded');
  const on = [
    ...base.kernel.plugins.map(({ info }) => info.name),
    ...lost.map((off) => off.plugin),
  ];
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

// The open report names plugins by their titles, like "Phrase maker", not "phrase-maker".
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

// The shipped presets' cards, each with its picture and family colour for the picker.
function listPickerCards(findText: FindText): PresetCard[] {
  return listPresetCards(findText).map((card) => ({ ...card, ...findPresetLook(card.id) }));
}

// The intro, then "Who's making today?", each once per user of this browser. Both cover the window.
// The intro stays on top while it fades up into the picker, which goes in underneath once the intro is seen.
function StartScreens({ parts, findText, isLinkVisit }: NoticesProps): ReactNode {
  const values = useSyncExternalStore(parts.userSettings.subscribe, parts.userSettings.read);
  const { base } = useSyncExternalStore(parts.pluginSet.subscribe, parts.pluginSet.read);
  const [isIntroLeaving, setIsIntroLeaving] = useState(false);
  const screen = findStartScreen(values, isLinkVisit);
  const isIntroShown = screen === 'intro' || isIntroLeaving;
  return (
    <>
      {screen === 'picker' && (
        <Welcome
          presets={listPickerCards(findText)}
          findText={findText}
          choose={(presetId) => void answerWelcome(parts.pluginSet, presetId)}
          defaultPreset={DEFAULT_PRESET_ID}
          skip={() => {
            void parts.pluginSet.choosePreset(DEFAULT_PRESET_ID);
          }}
        />
      )}
      {isIntroShown && (
        <Intro
          registry={base.kernel.registry}
          parts={{ kernel: base.kernel, findText }}
          handOver={() => {
            setIsIntroLeaving(true);
            void parts.userSettings.change(INTRO_SEEN_KEY, true);
          }}
          finish={() => {
            setIsIntroLeaving(false);
          }}
        />
      )}
    </>
  );
}

// While the last save failed, the dialogs that offer a reload wait, so the notification that offers a download can be used.
function useCanReload(storage: NoticesProps['parts']['storage']): boolean {
  const saveState = useSyncExternalStore(
    (listener) => storage.appStorage.onSaveState(listener),
    () => storage.readSaveState(),
  );
  return saveState !== 'failed';
}

type LostPartsProps = NoticeProps & { isIntroSeen: boolean; onReload: () => void };

// It waits for the intro to end, then comes a frame after the picker or Home, which take the focus as they open.
function LostParts({ parts, findText, isIntroSeen, onReload }: LostPartsProps): ReactNode {
  const { base } = useSyncExternalStore(parts.pluginSet.subscribe, parts.pluginSet.read);
  const [canShow, setCanShow] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setCanShow(isIntroSeen);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [isIntroSeen]);
  if (!canShow) return null;
  return (
    <MissingPartsPrompt
      turnedOff={base.kernel.turnedOff}
      findText={findText}
      announcer={parts.announcer}
      onReload={onReload}
    />
  );
}

// The other-tab warning stays at the top of the window while it applies; the rest are dialogs.
export function Notices({ parts, findText, isLinkVisit }: NoticesProps): ReactNode {
  const isOpenElsewhere = useSyncExternalStore(parts.otherTab.subscribe, parts.otherTab.read);
  const { status } = useSyncExternalStore(parts.run.subscribe, parts.run.read);
  const { base } = useSyncExternalStore(parts.pluginSet.subscribe, parts.pluginSet.read);
  const values = useSyncExternalStore(parts.userSettings.subscribe, parts.userSettings.read);
  const update = useAppUpdate(base.kernel.turnedOff);
  useAnnounceOnce(
    isOpenElsewhere,
    findText('storage.openInAnotherTab'),
    parts.announcer,
    'assertive',
  );
  const canReload = useCanReload(parts.storage);
  // Stop the run and save any waiting change before the new version loads.
  async function reload(): Promise<void> {
    parts.pluginSet.read().base.engine.stop();
    await parts.storage.saveInBackground();
    if (parts.storage.readSaveState() !== 'failed') await update.reload();
  }
  return (
    <>
      {isOpenElsewhere && <p className="rbs-notice">{findText('storage.openInAnotherTab')}</p>}
      <StartScreens parts={parts} findText={findText} isLinkVisit={isLinkVisit} />
      <OpenReportWithOffer parts={parts} findText={findText} />
      <UpdatePrompt
        isUpdateReady={update.isUpdateReady && canReload}
        isFileMissing={update.isFileMissing && canReload}
        isRunning={status !== 'stopped'}
        findText={findText}
        announcer={parts.announcer}
        onReload={() => void reload()}
      />
      {!update.isFileMissing && canReload && (
        <LostParts
          parts={parts}
          findText={findText}
          isIntroSeen={findStartScreen(values, isLinkVisit) !== 'intro'}
          onReload={() => void reload()}
        />
      )}
    </>
  );
}
