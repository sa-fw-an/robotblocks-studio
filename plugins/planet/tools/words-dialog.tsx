import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { TextBox } from './text-box';

// A short reason is enough.
const MOST_REASON_CHARS = 300;

type WordsDialogProps = {
  api: PluginApi;
  // A text key under which `title`, `body`, `confirm` and `cancel` are found.
  words: 'reportDialog' | 'reportPlaylistDialog';
  title: string;
  status: ReactNode;
  confirm: (typed: string) => void;
  cancel: () => void;
};

/** Asks why a project or a playlist is reported. The reason may stay empty. */
export function WordsDialog({
  api,
  words,
  title,
  status,
  confirm,
  cancel,
}: WordsDialogProps): ReactNode {
  const [typed, setTyped] = useState('');
  const find = (key: string) => api.text.find(`${words}.${key}`);
  return (
    <DialogBox
      role="dialog"
      title={find('title')}
      confirm={{
        words: find('confirm'),
        press: () => {
          confirm(typed);
        },
      }}
      cancel={{ words: find('cancel'), press: cancel }}
    >
      <div className="planet-form">
        <p>{find('body').replace('{title}', () => title)}</p>
        <TextBox
          label={api.text.find('reportDialog.reason')}
          value={typed}
          change={setTyped}
          mostChars={MOST_REASON_CHARS}
        />
        {status}
      </div>
    </DialogBox>
  );
}
