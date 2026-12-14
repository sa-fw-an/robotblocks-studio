import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';

type AskDialogProps = {
  api: PluginApi;
  // A text key under which `title`, `body`, `confirm` and `cancel` are found, like `reportDialog`.
  words: string;
  projectTitle: string;
  confirm: () => void;
  cancel: () => void;
};

/** Asks before something that can't be undone, like Report or Delete, naming the project. Cancel takes the focus. */
export function AskDialog({
  api,
  words,
  projectTitle,
  confirm,
  cancel,
}: AskDialogProps): ReactNode {
  const find = (key: string) => api.text.find(`${words}.${key}`);
  return (
    <DialogBox
      role="alertdialog"
      title={find('title')}
      confirm={{ words: find('confirm'), press: confirm }}
      cancel={{ words: find('cancel'), press: cancel }}
      isDestructive
    >
      <p>{find('body').replace('{title}', projectTitle)}</p>
    </DialogBox>
  );
}
