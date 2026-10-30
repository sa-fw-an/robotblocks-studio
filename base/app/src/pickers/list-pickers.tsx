import { useContext } from 'react';
import type { PickerProps, PlainValue } from '@rbs/plugin-api';
import { ChoiceList } from './choice-list';
import type { Choice } from './choice-list';
import { PickerWordsContext } from './picker-words';

// An empty slot has nothing picked (04 §5.1).
function pickedYesNo(value: PlainValue): string | undefined {
  if (value === null) return undefined;
  return value === true ? 'yes' : 'no';
}

/** The picker for a `yes-no` slot: yes or no (04 §5.2). */
export function YesNoSwitch(props: PickerProps) {
  const { findText } = useContext(PickerWordsContext);
  const choices: Choice[] = [
    { key: 'yes', word: findText('pickers.yes'), value: true },
    { key: 'no', word: findText('pickers.no'), value: false },
  ];
  return (
    <ChoiceList
      label={findText('pickers.choices')}
      choices={choices}
      pickedKey={pickedYesNo(props.value)}
      onChoose={(value) => {
        props.commit(value);
      }}
    />
  );
}

/** The picker for a `dropdown` slot: its fixed list, saved by id and shown in words (04 §5.4). */
export function DropdownList(props: PickerProps) {
  const { findText, findOptionWord } = useContext(PickerWordsContext);
  const ids = props.options === undefined || 'kind' in props.options ? [] : props.options;
  const choices = ids.map((id) => ({ key: id, word: findOptionWord(id), value: id }));
  return (
    <ChoiceList
      label={findText('pickers.choices')}
      choices={choices}
      pickedKey={typeof props.value === 'string' ? props.value : undefined}
      onChoose={(value) => {
        props.commit(value);
      }}
    />
  );
}
