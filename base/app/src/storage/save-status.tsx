import { useEffect, useState } from 'react';
import type { FindText } from '../find-text';
import type { AppStorage, SaveState } from '../storage';

export type SaveStatusProps = {
  appStorage: Pick<AppStorage, 'onSaveState'>;
  findText: FindText;
  /** Downloads the project as a save file, so nothing is lost while storage is full (10 §7.4). */
  onDownload: () => void;
};

/** "Saved" or "Saving…" under the title, and a banner that stays while the browser can't save (09 §5, §10.2). */
export function SaveStatus({ appStorage, findText, onDownload }: SaveStatusProps) {
  const [saveState, setSaveState] = useState<SaveState>('saved');
  useEffect(() => appStorage.onSaveState(setSaveState), [appStorage]);
  if (saveState === 'failed') {
    return (
      <div role="alert">
        <p>{findText('storage.full')}</p>
        <button type="button" onClick={onDownload}>
          {findText('storage.download')}
        </button>
      </div>
    );
  }
  return (
    <span role="status">
      {findText(saveState === 'saving' ? 'storage.saving' : 'storage.saved')}
    </span>
  );
}
