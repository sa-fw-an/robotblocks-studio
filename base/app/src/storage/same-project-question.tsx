import { useState } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { shownTitle } from '../shown-title';
import { fillWords } from '../window/language-files';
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
  const title = shownTitle(choice.title, findText);
  return (
    <DialogBox
      role="alertdialog"
      title={findText('storage.sameProject')}
      confirm={{
        words: findText('storage.keepBoth'),
        press: () => {
          choice.answer({ copyTitle: fillWords(findText('window.start.copyOf'), { title }) });
        },
      }}
      other={{
        words: findText('storage.replace'),
        press: () => {
          choice.answer('replace');
        },
      }}
    >
      <p>{title}</p>
    </DialogBox>
  );
}
