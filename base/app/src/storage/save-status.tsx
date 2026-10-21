import { useEffect, useState } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { AppStorage, SaveState } from '../storage';

export type SaveStatusProps = {
  appStorage: Pick<AppStorage, 'onSaveState'>;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  /** Downloads the project as a save file, so nothing is lost while storage is full (10 §7.4). */
  onDownload: () => void;
};

// "Saving…" after every edit would talk over everything else, so only a failed save is heard,
// once until a save works again, through the one announcer (09 §10.1, §13.1).
function useSaveStateHeardOnFailure(props: SaveStatusProps): SaveState {
  const { appStorage, findText, announcer } = props;
  const [saveState, setSaveState] = useState<SaveState>('saved');
  useEffect(() => {
    let isFailureHeard = false;
    return appStorage.onSaveState((state) => {
      setSaveState(state);
      if (state === 'saved') isFailureHeard = false;
      if (state !== 'failed' || isFailureHeard) return;
      isFailureHeard = true;
      announcer.announce(findText('storage.full'), 'assertive');
    });
  }, [appStorage, findText, announcer]);
  return saveState;
}

/** "Saved" or "Saving…" under the title, and a banner that stays while the browser can't save (09 §5, §10.2). */
export function SaveStatus(props: SaveStatusProps) {
  const { findText, onDownload } = props;
  const saveState = useSaveStateHeardOnFailure(props);
  if (saveState === 'failed') {
    return (
      <div>
        <p>{findText('storage.full')}</p>
        <button type="button" onClick={onDownload}>
          {findText('storage.download')}
        </button>
      </div>
    );
  }
  return <span>{findText(saveState === 'saving' ? 'storage.saving' : 'storage.saved')}</span>;
}
