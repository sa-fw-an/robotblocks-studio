import { useEffect, useState } from 'react';
import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';
import type { AppStorage, SaveState } from '../storage';

export type SaveStatusProps = {
  appStorage: Pick<AppStorage, 'onSaveState'>;
  findText: FindText;
  notifications: Pick<NotificationStore, 'notify' | 'dismiss'>;
  /** Downloads the project as a save file, so nothing is lost while storage is full (10 §7.4). Keep it the same function between drawings. */
  onDownload: () => void;
};

// "Saving…" after every edit would talk over everything else, so only a failed save is shown and heard:
// one error notification until a save works again, which then takes it away (09 §10.2).
function useSaveStateWithFullNotice(props: SaveStatusProps): SaveState {
  const { appStorage, findText, notifications, onDownload } = props;
  const [saveState, setSaveState] = useState<SaveState>('saved');
  useEffect(() => {
    let shownId: number | undefined;
    return appStorage.onSaveState((state) => {
      setSaveState(state);
      if (state === 'saved' && shownId !== undefined) {
        notifications.dismiss(shownId);
        shownId = undefined;
      }
      if (state !== 'failed' || shownId !== undefined) return;
      shownId = notifications.notify({
        kind: 'error',
        words: findText('storage.full'),
        action: { words: findText('storage.download'), act: onDownload },
      });
    });
  }, [appStorage, findText, notifications, onDownload]);
  return saveState;
}

/** "Saved", "Saving…" or "Not saved" under the title; while the browser can't save, an error notification offers a download (09 §5, §10.2). */
export function SaveStatus(props: SaveStatusProps) {
  const { findText } = props;
  const saveState = useSaveStateWithFullNotice(props);
  if (saveState === 'failed') return <span>{findText('window.saveState.failed')}</span>;
  return <span>{findText(saveState === 'saving' ? 'storage.saving' : 'storage.saved')}</span>;
}
