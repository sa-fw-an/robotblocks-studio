import { assetIdOf, isPlainObject } from '@rbs/plugin-api';
import { useContext } from 'react';
import type { PickerProps, PlainValue } from '@rbs/plugin-api';
import { ChoiceList } from './choice-list';
import type { Choice } from './choice-list';
import { PickerWordsContext } from './picker-words';
import { fillWords } from '../window/language-files';

/** A quick pick for a file slot: an asset's id and its name to show. The slot saves only the id. */
export type FileChoice = { asset: string; name: string };

function readFileChoice(pick: PlainValue): Choice | undefined {
  if (!isPlainObject(pick)) return undefined;
  const { asset, name } = pick;
  if (typeof asset !== 'string' || typeof name !== 'string') return undefined;
  return { key: asset, word: name, value: { asset } };
}

/** The picker for a `file` slot: it chooses a file already in the project. A plugin adds new files. */
export function FileChooser(props: PickerProps) {
  const { findText } = useContext(PickerWordsContext);
  const choices = props.quickPicks.flatMap((pick) => readFileChoice(pick) ?? []);
  if (choices.length === 0) {
    const add = findText('window.rail.add');
    return (
      <>
        <p className="rbs-picker-muted">{findText('pickers.noFiles')}</p>
        <p className="rbs-picker-muted">{fillWords(findText('pickers.howToAddFile'), { add })}</p>
      </>
    );
  }
  return (
    <ChoiceList
      label={findText('pickers.files')}
      choices={choices}
      pickedKey={assetIdOf(props.value)}
      onChoose={(value) => {
        props.commit(value);
      }}
    />
  );
}
