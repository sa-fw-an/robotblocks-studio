import { useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTuningService } from '../music/services';
import {
  withCents,
  withEqualDivisions,
  withRatio,
  withStepAdded,
  withoutStep,
  writeRatio,
} from './custom-ratios';
import type { EqualDivision } from './custom-ratios';
import type { TemperamentStep } from './temperament-steps';

type EditsSetup = {
  api: PluginApi;
  steps: readonly TemperamentStep[];
  pickedStep: number | undefined;
  pick: (step: number | undefined) => void;
};

// Each action is one edit step, so one undo takes it back (05 §4.3). Music says no to a list that breaks its rules.
function saveRatios(api: PluginApi, ratios: readonly string[], label: string): boolean {
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const changes = tuning.customTemperamentChanges({
    ratios,
    octave: tuning.customTemperament().octave,
  });
  if (changes === undefined) return false;
  api.program.apply({
    label: `temperament.steps.${label}`,
    source: 'tool',
    changes,
    focus: [],
  });
  return true;
}

function exactText(step: TemperamentStep): string {
  return step.ratioText.includes('/') ? step.ratioText : writeRatio(step.ratio);
}

/** The changes the tool makes to music's custom temperament, and whether the last one was refused. */
export function useCustomEdits({ api, steps, pickedStep, pick }: EditsSetup) {
  const [isRefused, setIsRefused] = useState(false);
  const ratios = steps.map((step) => step.ratioText);
  const save = (changed: readonly string[], label: string): boolean => {
    const isSaved = saveRatios(api, changed, label);
    setIsRefused(!isSaved);
    return isSaved;
  };
  return {
    isRefused,
    // Worked-out ratios are shown to 4 decimals, so they are saved from the exact ratio instead.
    copyToCustom: () => save(steps.map(exactText), 'copyToCustom'),
    changeRatio: (step: number, typed: string) =>
      save(withRatio(ratios, step, typed), 'changeStep'),
    changeCents: (step: number, cents: number) =>
      save(withCents(ratios, step, cents), 'changeStep'),
    addStep: () => {
      const cents = steps.map((step) => step.cents);
      const { ratios: changed, added } = withStepAdded(ratios, cents, pickedStep);
      if (save(changed, 'addStep')) pick(added);
    },
    removeStep: (step: number) => {
      if (save(withoutStep(ratios, step), 'removeStep')) pick(undefined);
    },
    divideEqually: (division: EqualDivision) => {
      const cents = steps.map((step) => step.cents);
      if (save(withEqualDivisions(ratios, cents, division), 'divideEqually')) pick(undefined);
    },
    loadRatios: (loaded: readonly string[]) => save(loaded, 'loadScala'),
  };
}

/** What the tool can do to the custom temperament. */
export type CustomEdits = ReturnType<typeof useCustomEdits>;
