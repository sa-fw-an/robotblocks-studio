import { useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { CustomTemperament, MusicTuningService } from '../music/services';
import {
  withCents,
  withEqualDivisions,
  withOctave,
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
  // The ratio the shown temperament repeats at, where its last step's gap ends.
  octave: TemperamentStep;
  pickedStep: number | undefined;
  pick: (step: number | undefined) => void;
};

// Each action is one edit step, so one undo takes it back (05 §4.3). Music says no to a list that breaks its rules.
function saveCustom(api: PluginApi, custom: CustomTemperament, label: string): boolean {
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const changes = tuning.customTemperamentChanges(custom);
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
export function useCustomEdits({ api, steps, octave, pickedStep, pick }: EditsSetup) {
  const [isRefused, setIsRefused] = useState(false);
  const ratios = steps.map((step) => step.ratioText);
  const stepCents = { steps: steps.map((step) => step.cents), octave: octave.cents };
  const saveAt = (changed: readonly string[], octaveText: string, label: string): boolean => {
    const isSaved = saveCustom(api, { ratios: changed, octave: octaveText }, label);
    setIsRefused(!isSaved);
    return isSaved;
  };
  const save = (changed: readonly string[], label: string) =>
    saveAt(changed, exactText(octave), label);
  return {
    isRefused,
    // Worked-out ratios are shown to 4 decimals, so they are saved from the exact ratio instead.
    copyToCustom: () => save(steps.map(exactText), 'copyToCustom'),
    changeRatio: (step: number, typed: string) =>
      save(withRatio(ratios, step, typed), 'changeStep'),
    changeCents: (step: number, cents: number) =>
      save(withCents(ratios, step, cents), 'changeStep'),
    addStep: () => {
      const { ratios: changed, added } = withStepAdded(ratios, stepCents, pickedStep);
      if (save(changed, 'addStep')) pick(added);
    },
    removeStep: (step: number) => {
      if (save(withoutStep(ratios, step), 'removeStep')) pick(undefined);
    },
    divideEqually: (division: EqualDivision) => {
      if (save(withEqualDivisions(ratios, stepCents, division), 'divideEqually')) pick(undefined);
    },
    changeOctave: (changed: TemperamentStep) => {
      const stretched = withOctave(ratios, stepCents, changed.cents);
      saveAt(stretched, changed.ratioText, 'changeOctave');
    },
    loadScala: (loaded: CustomTemperament) => saveAt(loaded.ratios, loaded.octave, 'loadScala'),
  };
}

/** What the tool can do to the custom temperament. */
export type CustomEdits = ReturnType<typeof useCustomEdits>;
