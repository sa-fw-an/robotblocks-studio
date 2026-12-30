import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Kernel } from '@rbs/kernel';
import { DialogBox } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import { useAnnounceOnce } from '../access/use-announce-once';
import type { FindText } from '../find-text';

type TurnedOffPlugins = Kernel['turnedOff'];

type MissingPartsPromptProps = {
  /** The plugins that are off, and why. Each rebuild gives a new list. */
  turnedOff: TurnedOffPlugins;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  /** Stops the run, saves, then loads the page again. */
  onReload: () => void;
};

/** Says that some plugins didn't download, like on a lost connection, so their blocks and tools are not there. */
export function MissingPartsPrompt(props: MissingPartsPromptProps): ReactNode {
  const { turnedOff, findText } = props;
  const [closedFor, setClosedFor] = useState<TurnedOffPlugins>();
  const isShown =
    closedFor !== turnedOff && turnedOff.some(({ reason }) => reason === 'notDownloaded');
  const words = findText('storage.missingParts');
  useAnnounceOnce(isShown, words, props.announcer);
  if (!isShown) return null;
  return (
    <DialogBox
      role="alertdialog"
      title={findText('storage.missingPartsTitle')}
      confirm={{ words: findText('storage.reload'), press: props.onReload }}
      cancel={{
        words: findText('storage.later'),
        press: () => {
          setClosedFor(turnedOff);
        },
      }}
    >
      <p>{words}</p>
    </DialogBox>
  );
}
