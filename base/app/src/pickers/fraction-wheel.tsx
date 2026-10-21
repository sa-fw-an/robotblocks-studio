import { useContext, useState } from 'react';
import type { PickerProps } from '@rbs/plugin-api';
import { PickerWordsContext } from './picker-words';
import { readFractionValue, valueToText } from './read-typed';
import { Wheel } from './wheel';

/** The picker for a `fraction` slot: quick picks on a wheel, and a box for any exact fraction, like 1/3 (04 §5.2). */
export function FractionWheel(props: PickerProps) {
  const { findText } = useContext(PickerWordsContext);
  const [picked, setPicked] = useState(valueToText(props.value));
  const wedges = props.quickPicks.map((pick) => ({
    key: valueToText(pick),
    word: valueToText(pick),
  }));
  const label = findText('pickers.quickPicks');
  return (
    <Wheel
      picker={props}
      label={label}
      rings={[{ label, wedges, picked }]}
      startText={valueToText(props.value)}
      onPick={(_ring, key) => {
        setPicked(key);
        return key;
      }}
      read={readFractionValue}
    />
  );
}
