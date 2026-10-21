import { useId } from 'react';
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
