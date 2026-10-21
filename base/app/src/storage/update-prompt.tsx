import { useState } from 'react';
import type { FindText } from '../find-text';

export type UpdatePromptProps = {
  /** A new version is downloaded and waiting. */
  isUpdateReady: boolean;
  /** A file this version needs is gone from the host after a deploy (10 §6.3). */
  isFileMissing: boolean;
  isRunning: boolean;
  findText: FindText;
  /** Stops the run, saves, then reloads into the new version (10 §6.2). */
  onReload: () => void;
};

/** "A new version is ready. Reload when you're done?" It waits while a program runs, and never reloads by itself (10 §6). */
export function UpdatePrompt(props: UpdatePromptProps) {
  const { findText } = props;
  const [isClosed, setIsClosed] = useState(false);
  const isShown = props.isFileMissing || (props.isUpdateReady && !isClosed && !props.isRunning);
  if (!isShown) return null;
  return (
    <div role="status">
      <p>{findText(props.isFileMissing ? 'storage.updateNeeded' : 'storage.updateReady')}</p>
      <button type="button" onClick={props.onReload}>
        {findText('storage.reload')}
      </button>
      {!props.isFileMissing && (
        <button
          type="button"
          onClick={() => {
            setIsClosed(true);
          }}
        >
          {findText('storage.later')}
        </button>
      )}
    </div>
  );
}
