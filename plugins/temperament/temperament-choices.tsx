import type { ReactNode } from 'react';
import { Dropdown } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService, MusicTuningService } from '../music/services';
import { BASE_NAMES, semitonesOfBase } from './base-pitch';
import type { TemperamentChoice } from './temperament-blocks';
import { allTemperaments, temperamentWords } from './temperament-names';

type ChoiceProps = {
  api: PluginApi;
  choice: TemperamentChoice;
  change: (choice: TemperamentChoice) => void;
};

/** The temperament and the base pitch it starts from, as two lists side by side. */
export function TemperamentChoices({ api, choice, change }: ChoiceProps): ReactNode {
  const key = api.services.get<MusicKeyService>('music.key');
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const tuningLabel = api.text.find('tuning');
  const baseLabel = api.text.find('base');
  return (
    <div className="rbs-tool-form">
      <label className="rbs-tool-field">
        {tuningLabel}
        <Dropdown
          label={tuningLabel}
          options={allTemperaments(tuning).map((name) => ({
            value: name,
            label: temperamentWords(api, name),
          }))}
          value={choice.name}
          onChange={(name) => {
            change({ ...choice, name });
          }}
        />
      </label>
      <label className="rbs-tool-field">
        {baseLabel}
        <Dropdown
          label={baseLabel}
          options={BASE_NAMES.map((name) => ({
            value: name,
            label: key.pitchWordsInProjectKey(semitonesOfBase({ ...choice.base, name })),
          }))}
          value={choice.base.name}
          onChange={(name) => {
            change({ ...choice, base: { ...choice.base, name } });
          }}
        />
      </label>
    </div>
  );
}
