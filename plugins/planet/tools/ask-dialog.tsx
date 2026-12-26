import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { DialogButton, PluginApi } from '@rbs/plugin-api';

type AskDialogProps = {
  api: PluginApi;
  // A text key under which `title`, `body`, `confirm` and `cancel` are found, like `clearDialog`.
  words: string;
  // Each `{name}` in the body is filled in, like `{title}`.
  fill: Readonly<Record<string, string>>;
  confirm: () => void;
  cancel: () => void;
  // The confirm button is red, unless nothing is lost.
  isSafe?: boolean;
  // A second answer, under `other` in the words, like "Save a moment first".
  other?: () => void;
};

/** Asks before something that changes the open project or goes to others, like going back or offering changes. Cancel takes the focus. */
export function AskDialog({
  api,
  words,
  fill,
  confirm,
  cancel,
  isSafe = false,
  other,
}: AskDialogProps): ReactNode {
  const find = (key: string) => api.text.find(`${words}.${key}`);
  let body = find('body');
  for (const [name, value] of Object.entries(fill)) body = body.replace(`{${name}}`, () => value);
  const otherButton: DialogButton | undefined =
    other === undefined ? undefined : { words: find('other'), press: other };
  return (
    <DialogBox
      role="alertdialog"
      title={find('title')}
      confirm={{ words: find('confirm'), press: confirm }}
      cancel={{ words: find('cancel'), press: cancel }}
      other={otherButton}
      isDestructive={!isSafe}
    >
      <p className="planet-question">{body}</p>
    </DialogBox>
  );
}
