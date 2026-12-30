import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';

type DeleteDialogProps = {
  find: (key: string) => string;
  title: string;
  question: string;
  done: () => void;
  cancel: () => void;
};

/** Asks before something the learner wrote goes for good: deleting it can't be undone. */
export function DeleteDialog({
  find,
  title,
  question,
  done,
  cancel,
}: DeleteDialogProps): ReactNode {
  return (
    <DialogBox
      role="alertdialog"
      title={title}
      confirm={{ words: find('journal.delete'), press: done }}
      cancel={{ words: find('lesson.cancel'), press: cancel }}
      isDestructive
    >
      <p>{question}</p>
    </DialogBox>
  );
}
