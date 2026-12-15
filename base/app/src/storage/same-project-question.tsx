import { useState } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { ChooseForSameProject, SameProjectChoice } from './project-files';

/** A "Replace it or keep both?" question waiting for the user. */
export type PendingChoice = { title: string; answer: (choice: SameProjectChoice) => void };

/** Opening a file that is already stored asks "Replace it or keep both?" and waits for the answer. */
export function useSameProjectChoice() {
  const [pendingChoice, setPendingChoice] = useState<PendingChoice>();
  const choose: ChooseForSameProject = (title) =>
    new Promise((resolve) => {
      setPendingChoice({
        title,
        answer: (choice) => {
          setPendingChoice(undefined);
          resolve(choice);
        },
      });
    });
  return { pendingChoice, choose };
}

type SameProjectDialogProps = { choice: PendingChoice; findText: FindText };

/** Asks "Replace it" or "Keep both" when a project with the same id is already stored. Escape keeps both, the safe answer. */
export function SameProjectDialog({ choice, findText }: SameProjectDialogProps) {
  return (
    <DialogBox
      role="alertdialog"
      title={findText('storage.sameProject')}
      confirm={{
        words: findText('storage.keepBoth'),
        press: () => {
          choice.answer('keepBoth');
        },
      }}
      other={{
        words: findText('storage.replace'),
        press: () => {
          choice.answer('replace');
        },
      }}
    >
      <p>{choice.title === '' ? findText('storage.untitled') : choice.title}</p>
    </DialogBox>
  );
}
