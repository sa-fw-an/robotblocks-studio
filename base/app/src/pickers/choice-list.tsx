import { useEffect } from 'react';
import type { PlainValue } from '@rbs/plugin-api';
import { BUTTON_STYLE, COLUMN_STYLE, PICKED_BUTTON_STYLE } from './picker-styles';
import { useRovingFocus } from './roving-focus';

/** One choice in a list picker: a key for React, the word to show, and the value it picks. */
export type Choice = { key: string; word: string; value: PlainValue };

type ChoiceListProps = {
  label: string;
  choices: readonly Choice[];
  pickedKey: string | undefined;
  onChoose: (value: PlainValue) => void;
};

const OPTION_STYLE = { ...BUTTON_STYLE, display: 'flex', alignItems: 'center' };
const PICKED_OPTION_STYLE = { ...PICKED_BUTTON_STYLE, display: 'flex', alignItems: 'center' };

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
    <div role="listbox" aria-label={label} style={COLUMN_STYLE}>
      {choices.map((choice, index) => (
        <div
          key={choice.key}
          ref={(element) => {
            roving.setElement(index, element);
          }}
          role="option"
          aria-selected={choice.key === pickedKey}
          tabIndex={index === roving.focusIndex ? 0 : -1}
          style={choice.key === pickedKey ? PICKED_OPTION_STYLE : OPTION_STYLE}
          onClick={() => {
            onChoose(choice.value);
          }}
          onKeyDown={(event) => {
            roving.handleKey(event, () => {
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
