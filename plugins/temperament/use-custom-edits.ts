import { useState } from 'react';
import { readFraction } from '@rbs/plugin-api';
import type { Fraction, PluginApi } from '@rbs/plugin-api';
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
import { withStackedRatio } from './stacked-ratio';
import { CUSTOM_TEMPERAMENT, isEditable } from './temperament-steps';
import type { TemperamentStep } from './temperament-steps';
import type { Preview } from './use-preview';

type EditsSetup = {
  api: PluginApi;
  // The temperament shown: `custom`, a named one, or one of music's that Edit as custom copies.
  name: string;
  steps: readonly TemperamentStep[];
  // The ratio the shown temperament repeats at, where its last step's gap ends.
  octave: TemperamentStep;
  pickedStep: number | undefined;
  pick: (step: number | undefined) => void;
  preview: Preview;
};

// Each action is one edit step, so one undo takes it back. Music says no to a list that breaks its rules.
function saveCustom(
  api: PluginApi,
  name: string,
  custom: CustomTemperament,
  label: string,
): boolean {
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const changes = tuning.customTemperamentChanges(name, custom);
  if (changes === undefined) return false;
  api.program.apply({
    label: `temperament.steps.${label}`,
    source: 'tool',
    changes,
    focus: [],
  });
  return true;
}

/** A step's ratio as it is saved: a fraction stays one, any other is written exactly, not to 4 decimals. */
export function exactText(step: TemperamentStep): string {
  return step.ratioText.includes('/') ? step.ratioText : writeRatio(step.ratio);
}

/** Why the last change was not made: music refused it, or the typed text is not a ratio. */
export type EditProblem = 'refused' | 'notARatio';

// Saves a change, or holds it in the preview while the preview is on, and says why one was not made.
function useSaving(api: PluginApi, name: string, preview: Preview) {
  const [problem, setProblem] = useState<EditProblem | undefined>(undefined);
  // A file or a copy changes the project at once, so changes held before it are dropped.
  const saveNow = (target: string, custom: CustomTemperament, label: string): boolean => {
    preview.discard();
    const isSaved = saveCustom(api, target, custom, label);
    setProblem(isSaved ? undefined : 'refused');
    return isSaved;
  };
  const saveAt = (changed: readonly string[], octaveText: string, label: string): boolean => {
    const custom = { ratios: changed, octave: octaveText };
    if (!preview.isOn) return saveNow(name, custom, label);
    const isHeld = preview.hold(custom);
    setProblem(isHeld ? undefined : 'refused');
    return isHeld;
  };
  return { problem, setProblem, saveNow, saveAt };
}

type SaveNow = (target: string, custom: CustomTemperament, label: string) => boolean;

// These change the project at once, even while the preview is on: a copy, and a loaded file.
function directEdits(
  { api, name, steps, octave }: Pick<EditsSetup, 'api' | 'name' | 'steps' | 'octave'>,
  saveNow: SaveNow,
) {
  return {
    // Worked-out ratios are shown to 4 decimals, so they are saved from the exact ratio instead.
    copyToCustom: () =>
      saveNow(
        CUSTOM_TEMPERAMENT,
        { ratios: steps.map(exactText), octave: exactText(octave) },
        'copyToCustom',
      ),
    // A file goes into the temperament shown when the tool can change it, else into the custom one.
    loadScala: (loaded: CustomTemperament) => {
      const tuning = api.services.get<MusicTuningService>('music.tuning');
      return saveNow(isEditable(name, tuning) ? name : CUSTOM_TEMPERAMENT, loaded, 'loadScala');
    },
  };
}

/** The changes the tool makes to the custom temperament or a named one, and why the last one was not made. */
export function useCustomEdits(setup: EditsSetup) {
  const { api, name, steps, octave, pickedStep, pick, preview } = setup;
  const { problem, setProblem, saveNow, saveAt } = useSaving(api, name, preview);
  const ratios = steps.map((step) => step.ratioText);
  const stepCents = { steps: steps.map((step) => step.cents), octave: octave.cents };
  const save = (changed: readonly string[], label: string) =>
    saveAt(changed, exactText(octave), label);
  return {
    problem,
    ...directEdits(setup, saveNow),
    changeRatio: (step: number, typed: string) => {
      if (readFraction(typed) !== undefined)
        return save(withRatio(ratios, step, typed), 'changeStep');
      setProblem('notARatio');
      return false;
    },
    changeCents: (step: number, cents: number) =>
      save(withCents(ratios, step, cents), 'changeStep'),
    stackRatio: (ratio: Fraction, times: number) => {
      if (save(withStackedRatio(ratios, stepCents, ratio, times), 'stackRatio')) pick(undefined);
    },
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
  };
}

/** What the tool can do to the custom temperament or a named one. */
export type CustomEdits = ReturnType<typeof useCustomEdits>;
