import { useContext } from 'react';
import type { PickerProps } from '@rbs/plugin-api';
import { PickerWordsContext } from './picker-words';
import { readFractionValue, valueToText } from './read-typed';
import { useTypedValue } from './typed-value';
import { TypedValueBox } from './typed-value-box';
import { Wheel } from './wheel';

/** The picker for a `fraction` slot: quick picks on a wheel, and a box for any exact fraction, like 1/3 (04 §5.2). */
export function FractionWheel(props: PickerProps) {
  const { findText } = useContext(PickerWordsContext);
  const typed = useTypedValue(props, valueToText(props.value), readFractionValue);
  const wedges = props.quickPicks.map((pick) => ({
    key: valueToText(pick),
    word: valueToText(pick),
  }));
  return (
    <Wheel
      label={findText('pickers.quickPicks')}
      wedges={wedges}
      pickedKey={typed.text}
      onPick={typed.change}
    >
      <TypedValueBox typed={typed} inputMode="decimal" />
    </Wheel>
  );
}
