import { useState } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import { useAnnounceOnce } from '../access/use-announce-once';
import type { FindText } from '../find-text';

export type UpdatePromptProps = {
  /** A new version is downloaded and waiting. */
  isUpdateReady: boolean;
  /** A file this version needs is gone from the host after a deploy (10 §6.3). */
  isFileMissing: boolean;
  isRunning: boolean;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  /** Stops the run, saves, then reloads into the new version (10 §6.2). */
  onReload: () => void;
};

/** "A new version is ready. Reload when you're done?" It waits while a program runs, and never reloads by itself (10 §6). */
export function UpdatePrompt(props: UpdatePromptProps) {
  const { findText } = props;
  const [isClosed, setIsClosed] = useState(false);
  const isShown = props.isFileMissing || (props.isUpdateReady && !isClosed && !props.isRunning);
  const words = findText(props.isFileMissing ? 'storage.updateNeeded' : 'storage.updateReady');
  useAnnounceOnce(isShown, words, props.announcer);
  if (!isShown) return null;
  // A missing file means this version can't go on, so then there is no Later (10 §6.3).
  const later = {
    words: findText('storage.later'),
    press: () => {
      setIsClosed(true);
    },
  };
  return (
    <DialogBox
      role="alertdialog"
      title={findText('storage.updateTitle')}
      confirm={{ words: findText('storage.reload'), press: props.onReload }}
      cancel={props.isFileMissing ? undefined : later}
    >
      <p>{words}</p>
    </DialogBox>
  );
}
