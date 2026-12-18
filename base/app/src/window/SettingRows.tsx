import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { choicesNow } from '@rbs/plugin-api';
import type { PlainValue, Project, SettingDefinition } from '@rbs/plugin-api';
import type { SettingsScreenProps } from './SettingsPage';
import { SettingRow } from './SettingRow';
import { nearbyTextKey } from './setting-sections';
import type { SettingEntry } from './setting-sections';
import { changeSettingStep } from './setting-steps';
import { settingValue, storedValue } from './setting-value';
import { useProject } from './use-project';

// A choice setting lists the choices its plugin adds from the project too.
function withChoicesNow(definition: SettingDefinition, project: Project): SettingDefinition {
  if (definition.type !== 'choice') return definition;
  return { ...definition, choices: choicesNow(definition, project) };
}

type SettingRowsProps = SettingsScreenProps & { entries: SettingEntry[]; resetCount: number };

/** The rows of some settings: a user setting is stored for this browser, a project setting changes by an edit step. */
export function SettingRows(props: SettingRowsProps): ReactNode {
  const { entries, resetCount, userSettings, languages, findText } = props;
  const userValues = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const project = useProject(props.project);
  function change(entry: SettingEntry, value: PlainValue): void {
    if (entry.definition.scope === 'project') {
      props.project.apply(changeSettingStep(entry, value, props.project.read()));
      return;
    }
    void userSettings.change(entry.fullName, value);
  }
  return entries.map((entry) => {
    const { fullName, definition } = entry;
    return (
      <SettingRow
        key={`${fullName}-${resetCount}`}
        entry={{ fullName, definition: withChoicesNow(definition, project) }}
        value={settingValue(
          definition,
          storedValue(fullName, definition, userValues, project),
          project,
        )}
        findText={findText}
        choiceWords={(choice) => {
          if (fullName === 'app.language') return languages[choice] ?? choice;
          // A choice added from the project is a name people gave it, so it shows as it is.
          if (definition.type === 'choice' && !definition.choices.includes(choice)) return choice;
          return findText(nearbyTextKey(definition, choice));
        }}
        valueOptions={props.valueOptions(fullName)}
        change={(value) => {
          change(entry, value);
        }}
      />
    );
  });
}
