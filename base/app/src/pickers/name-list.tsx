import { useContext } from 'react';
import type { PickerProps, PlainValue } from '@rbs/plugin-api';
import { ChoiceList } from './choice-list';
import { COLUMN_STYLE } from './picker-styles';
import { PickerWordsContext } from './picker-words';
import { useTypedValue } from './typed-value';
import { TypedValueBox } from './typed-value-box';

function readName(text: string): PlainValue {
  return text.trim();
}

function isText(value: PlainValue): value is string {
  return typeof value === 'string';
}

// The host hands the names of this kind already in the project as the quick picks (04 §5.4).
export function NameList(props: PickerProps) {
  const { findText } = useContext(PickerWordsContext);
  // A blank name can't be told apart from no name, so a new name must hold words.
  const typed = useTypedValue(
    { ...props, rules: { ...props.rules, notEmpty: true } },
    '',
    readName,
  );
  const choices = props.quickPicks
    .filter(isText)
    .map((name) => ({ key: name, word: name, value: name }));
  return (
    <div style={COLUMN_STYLE}>
      <ChoiceList
        label={findText('pickers.names')}
        choices={choices}
        pickedKey={isText(props.value) ? props.value : undefined}
        onChoose={(value) => {
          props.commit(value);
        }}
      />
      <TypedValueBox typed={typed} label={findText('pickers.newName')} />
    </div>
  );
}
