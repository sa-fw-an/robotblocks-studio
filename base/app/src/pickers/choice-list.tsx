import { useEffect } from 'react';
import type { PlainValue } from '@rbs/plugin-api';
import { useRovingFocus } from './roving-focus';

/** One choice in a list picker: a key for React, the word to show, and the value it picks. */
export type Choice = { key: string; word: string; value: PlainValue };

type ChoiceListProps = {
  label: string;
  choices: readonly Choice[];
  pickedKey: string | undefined;
  onChoose: (value: PlainValue) => void;
};

/** A list of choices. Arrows move, and Enter, Space or a tap chooses one. */
export function ChoiceList({ label, choices, pickedKey, onChoose }: ChoiceListProps) {
  const pickedIndex = Math.max(
    0,
    choices.findIndex((choice) => choice.key === pickedKey),
  );
  const roving = useRovingFocus(choices.length, pickedIndex);

  // Focus starts on the picked choice when the list opens, so Enter right away keeps it.
  useEffect(() => {
    roving.focusElement(roving.focusIndex);
  }, []);

  return (
    <div role="listbox" aria-label={label} className="rbs-picker-column">
      {choices.map((choice, index) => (
        <div
          key={choice.key}
          ref={(element) => {
            roving.setElement(index, element);
          }}
          role="option"
          aria-selected={choice.key === pickedKey}
          tabIndex={index === roving.focusIndex ? 0 : -1}
          className={choice.key === pickedKey ? 'rbs-picker-button is-picked' : 'rbs-picker-button'}
          onClick={() => {
            onChoose(choice.value);
          }}
          onKeyDown={(event) => {
            roving.handleKey(event, event.key, () => {
              onChoose(choice.value);
            });
          }}
        >
          {choice.word}
        </div>
      ))}
    </div>
  );
}
