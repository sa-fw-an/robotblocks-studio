import { useId } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { SameProjectChoice } from './project-files';

export type SameProjectQuestionProps = {
  title: string;
  findText: FindText;
  onAnswer: (choice: SameProjectChoice) => void;
};

/** Asks "Replace it" or "Keep both" when a project with the same id is already stored (05 §11.3). */
export function SameProjectQuestion({ title, findText, onAnswer }: SameProjectQuestionProps) {
  const textId = useId();
  return (
    <div role="alertdialog" aria-labelledby={textId}>
      <p id={textId}>
        {findText('storage.sameProject')} {title === '' ? findText('storage.untitled') : title}
      </p>
      <button
        type="button"
        autoFocus
        onClick={() => {
          onAnswer('keepBoth');
        }}
      >
        {findText('storage.keepBoth')}
      </button>
      <button
        type="button"
        onClick={() => {
          onAnswer('replace');
        }}
      >
        {findText('storage.replace')}
      </button>
    </div>
  );
}

/** The same question as a dialog box over the window, for a file opened with Ctrl/Cmd+O. Escape keeps both, the safe answer. */
export function SameProjectDialog({ title, findText, onAnswer }: SameProjectQuestionProps) {
  return (
    <DialogBox
      role="alertdialog"
      title={findText('storage.sameProject')}
      confirm={{
        words: findText('storage.keepBoth'),
        press: () => {
          onAnswer('keepBoth');
        },
      }}
      other={{
        words: findText('storage.replace'),
        press: () => {
          onAnswer('replace');
        },
      }}
    >
      <p>{title === '' ? findText('storage.untitled') : title}</p>
    </DialogBox>
  );
}
