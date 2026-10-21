import type { PlainValue } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { SettingControl } from './SettingControl';
import { nearbyTextKey } from './setting-sections';
import type { SettingEntry } from './setting-sections';

type SettingRowProps = {
  entry: SettingEntry;
  value: PlainValue;
  findText: FindText;
  choiceWords: (choice: string) => string;
  change: (value: PlainValue) => void;
};

/** One row: the setting's name, a short line about it, where it is kept, and its control (09 §12). */
export function SettingRow({
  entry,
  value,
  findText,
  choiceWords,
  change,
}: SettingRowProps): ReactNode {
  const { definition } = entry;
  const label = findText(definition.label);
  const helpKey = nearbyTextKey(definition, 'help');
  const help = findText(helpKey);
  // Edit steps can't change project settings yet, so those are only shown (05 §5).
  const isProject = definition.scope === 'project';
  return (
    <div className="rbs-setting-row">
      <div className="rbs-setting-words">
        <span className="rbs-setting-name">{label}</span>
        <span className="rbs-setting-scope">
          {findText(`window.settings.scope.${definition.scope}`)}
        </span>
        {help !== helpKey && <span className="rbs-setting-help">{help}</span>}
        {isProject && (
          <span className="rbs-setting-help">{findText('window.settings.projectLater')}</span>
        )}
      </div>
      <SettingControl
        fullName={entry.fullName}
        definition={definition}
        value={value}
        label={label}
        choiceWords={choiceWords}
        isDisabled={isProject}
        change={change}
      />
    </div>
  );
}
