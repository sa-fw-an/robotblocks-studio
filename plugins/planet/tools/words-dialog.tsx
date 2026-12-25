import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { TextBox } from './text-box';

/** The most letters of a reason for a report: a short one. */
export const MOST_REASON_CHARS = 300;

type WordsDialogProps = {
  api: PluginApi;
  // A text key under which `title`, `body`, `confirm` and `cancel` are found, and the box's label.
  words: 'reportDialog' | 'reportPlaylistDialog' | 'branchDialog';
  box: { label: string; hint?: string; mostChars: number; isNeeded: boolean };
  title: string;
  confirm: (typed: string) => void;
  cancel: () => void;
};

/** Asks for a few words before a task, like why a project is reported or a branch's name. */
export function WordsDialog({
  api,
  words,
  box,
  title,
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
          if (!box.isNeeded || typed.trim() !== '') confirm(typed);
        },
      }}
      cancel={{ words: find('cancel'), press: cancel }}
    >
      <div className="planet-form">
        <p>{find('body').replace('{title}', () => title)}</p>
        <TextBox
          label={box.label}
          value={typed}
          placeholder={box.hint}
          change={setTyped}
          mostChars={box.mostChars}
        />
      </div>
    </DialogBox>
  );
}
