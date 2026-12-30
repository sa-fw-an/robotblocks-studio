import { useContext, useState } from 'react';
import type { PickerProps, PlainValue, SlotRules } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { PickerWordsContext } from './picker-words';
import { findRuleProblem } from './rule-check';

/** Turns typed text into a slot value, or gives undefined when the text can't be read. */
export type ReadText = (text: string) => PlainValue | undefined;

/** A text box's text, the problem to show if any, and what typing and OK do. */
export type TypedValue = {
  text: string;
  problem: string | undefined;
  change: (text: string) => void;
  commitText: () => void;
};

type ReadResult = { value: PlainValue } | { problem: string };

function readAndCheck(
  text: string,
  read: ReadText,
  rules: SlotRules,
  findText: FindText,
): ReadResult {
  const value = read(text);
  if (value === undefined) return { problem: findText('pickers.problems.unreadable') };
  const problem = findRuleProblem(rules, value, findText);
  return problem === undefined ? { value } : { problem };
}

// A good value is previewed as you type; a bad one is never sent, so the slot keeps its value.
export function useTypedValue(picker: PickerProps, startText: string, read: ReadText): TypedValue {
  const { findText } = useContext(PickerWordsContext);
  const [text, setText] = useState(startText);
  const [problem, setProblem] = useState<string | undefined>(undefined);

  function change(newText: string): void {
    setText(newText);
    setProblem(undefined);
    const result = readAndCheck(newText, read, picker.rules, findText);
    if ('value' in result) picker.preview(result.value);
    else picker.clearPreview();
  }

  function commitText(): void {
    const result = readAndCheck(text, read, picker.rules, findText);
    if ('problem' in result) {
      setProblem(result.problem);
      return;
    }
    picker.commit(result.value);
  }

  return { text, problem, change, commitText };
}
