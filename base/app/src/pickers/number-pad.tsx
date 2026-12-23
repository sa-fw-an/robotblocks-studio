import { useContext, useState } from 'react';
import type { PickerProps } from '@rbs/plugin-api';
import { PickerWordsContext } from './picker-words';
import { readNumber, valueToText } from './read-typed';
import { useTypedValue } from './typed-value';
import type { TypedValue } from './typed-value';
import { TypedValueBox } from './typed-value-box';

// One key: what it shows, its spoken name when the sign alone isn't clear, and how it changes the text.
// A typing key starts a new value when it is the first key pressed, so tapping 8 gives 8, not 48.
type PadKey = {
  word: string;
  labelKey?: string;
  isTyping: boolean;
  apply: (text: string) => string;
};

function changeSign(text: string): string {
  return text.startsWith('-') ? text.slice(1) : `-${text}`;
}

function addPoint(text: string): string {
  return text.includes('.') ? text : `${text}.`;
}

function typeDigit(digit: string): PadKey {
  return { word: digit, isTyping: true, apply: (text) => text + digit };
}

const PAD_KEYS: PadKey[] = [
  ...['7', '8', '9', '4', '5', '6', '1', '2', '3'].map(typeDigit),
  { word: '±', labelKey: 'pickers.changeSign', isTyping: false, apply: changeSign },
  typeDigit('0'),
  { word: '.', labelKey: 'pickers.point', isTyping: true, apply: addPoint },
  {
    word: '⌫',
    labelKey: 'pickers.deleteLast',
    isTyping: false,
    apply: (text) => text.slice(0, -1),
  },
];

function QuickPicks({ picker, onPick }: { picker: PickerProps; onPick: (text: string) => void }) {
  const { findText } = useContext(PickerWordsContext);
  if (picker.quickPicks.length === 0) return null;
  return (
    <div role="group" aria-label={findText('pickers.quickPicks')} className="rbs-picker-row">
      {picker.quickPicks.map((pick) => (
        <button
          key={valueToText(pick)}
          type="button"
          className={pick === picker.value ? 'rbs-picker-button is-picked' : 'rbs-picker-button'}
          onClick={() => {
            onPick(valueToText(pick));
          }}
        >
          {valueToText(pick)}
        </button>
      ))}
    </div>
  );
}

function NumberKeys({ typed }: { typed: TypedValue }) {
  const { findText } = useContext(PickerWordsContext);
  const [hasPressedKey, setHasPressedKey] = useState(false);
  function press(padKey: PadKey): void {
    const startText = padKey.isTyping && !hasPressedKey ? '' : typed.text;
    setHasPressedKey(true);
    typed.change(padKey.apply(startText));
  }
  return (
    <div role="group" aria-label={findText('pickers.keys')} className="rbs-picker-keys">
      {PAD_KEYS.map((padKey) => (
        <button
          key={padKey.word}
          type="button"
          className="rbs-picker-button"
          aria-label={padKey.labelKey === undefined ? undefined : findText(padKey.labelKey)}
          onClick={() => {
            press(padKey);
          }}
        >
          {padKey.word}
        </button>
      ))}
    </div>
  );
}

// In many languages a phone's number keys have a comma and no point.
function readWithComma(text: string): number | undefined {
  return readNumber(text.replace(',', '.'));
}

/** The picker for a `number` slot: quick picks, a text box and big number keys. */
export function NumberPad(props: PickerProps) {
  const typed = useTypedValue(props, valueToText(props.value), readWithComma);
  return (
    <div className="rbs-picker-column">
      <QuickPicks picker={props} onPick={typed.change} />
      <TypedValueBox typed={typed} inputMode="decimal" />
      <NumberKeys typed={typed} />
    </div>
  );
}
