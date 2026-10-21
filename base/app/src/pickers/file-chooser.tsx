import { useContext } from 'react';
import type { PickerProps, PlainObject, PlainValue } from '@rbs/plugin-api';
import { ChoiceList } from './choice-list';
import type { Choice } from './choice-list';
import { MUTED_STYLE } from './picker-styles';
import { PickerWordsContext } from './picker-words';

/** A quick pick for a file slot: an asset's id and its name to show. The slot saves only the id. */
export type FileChoice = { asset: string; name: string };

function isPlainObject(value: PlainValue): value is PlainObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readFileChoice(pick: PlainValue): Choice | undefined {
  if (!isPlainObject(pick)) return undefined;
  const { asset, name } = pick;
  if (typeof asset !== 'string' || typeof name !== 'string') return undefined;
  return { key: asset, word: name, value: { asset } };
}

function pickedAsset(value: PlainValue): string | undefined {
  if (!isPlainObject(value)) return undefined;
  return typeof value.asset === 'string' ? value.asset : undefined;
}

// Step 2 only chooses files already in the project: no edit step adds assets yet (05 §5).
export function FileChooser(props: PickerProps) {
  const { findText } = useContext(PickerWordsContext);
  const choices = props.quickPicks.flatMap((pick) => readFileChoice(pick) ?? []);
  if (choices.length === 0) return <p style={MUTED_STYLE}>{findText('pickers.noFiles')}</p>;
  return (
    <ChoiceList
      label={findText('pickers.files')}
      choices={choices}
      pickedKey={pickedAsset(props.value)}
      onChoose={(value) => {
        props.commit(value);
      }}
    />
  );
}
