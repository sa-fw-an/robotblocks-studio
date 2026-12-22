import type { DropdownOption, PlainValue, SettingDefinition } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { fillWords } from './language-files';
import { SettingControl } from './SettingControl';
import { nearbyTextKey } from './setting-sections';
import type { SettingEntry } from './setting-sections';

type SettingRowProps = {
  entry: SettingEntry;
  value: PlainValue;
  findText: FindText;
  choiceWords: (choice: string) => string;
  valueOptions: readonly DropdownOption[] | undefined;
  change: (value: PlainValue) => void;
};

// A number with both limits says them, so a value outside them isn't a surprise.
function rangeWords(definition: SettingDefinition, findText: FindText): string | undefined {
  if (definition.type !== 'number') return undefined;
  const { min, max } = definition.rules ?? {};
  if (min === undefined || max === undefined) return undefined;
  return fillWords(findText('window.settings.range'), { min, max });
}

type SettingWordsProps = { definition: SettingDefinition; label: string; findText: FindText };

// The setting's name, its help line and its limits. Only a setting kept in this project says where it is kept.
function SettingWords({ definition, label, findText }: SettingWordsProps): ReactNode {
  const helpKey = nearbyTextKey(definition, 'help');
  const help = findText(helpKey);
  const range = rangeWords(definition, findText);
  return (
    <div className="rbs-setting-words">
      <span className="rbs-setting-name">{label}</span>
      {definition.scope === 'project' && (
        <span className="rbs-setting-scope">{findText('window.settings.scope.project')}</span>
      )}
      {help !== helpKey && <span className="rbs-setting-help">{help}</span>}
      {range !== undefined && <span className="rbs-setting-help">{range}</span>}
    </div>
  );
}

/** One row: the setting's name, a short line about it, and its control. */
export function SettingRow({
  entry,
  value,
  findText,
  choiceWords,
  valueOptions,
  change,
}: SettingRowProps): ReactNode {
  const { definition } = entry;
  const label = findText(definition.label);
  return (
    <div className="rbs-setting-row">
      <SettingWords definition={definition} label={label} findText={findText} />
      <SettingControl
        fullName={entry.fullName}
        definition={definition}
        value={value}
        label={label}
        choiceWords={choiceWords}
        valueOptions={valueOptions}
        isProject={definition.scope === 'project'}
        change={change}
      />
    </div>
  );
}
