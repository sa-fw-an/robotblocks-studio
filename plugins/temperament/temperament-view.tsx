import { useState } from 'react';
import type { ReactNode } from 'react';
import { useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { BlockId, PluginApi, ToolProps } from '@rbs/plugin-api';
import type { MusicKeyService, MusicTuningService } from '../music/services';
import { BASE_NAMES, semitonesOfBase } from './base-pitch';
import { EqualDivisionForm } from './equal-division-form';
import { OctaveForm } from './octave-form';
import { playHertz } from './play-steps';
import { makeTemperamentBlock, readSetupTemperament } from './temperament-blocks';
import type { TemperamentChoice } from './temperament-blocks';
import { ScalaButtons } from './scala-buttons';
import { TemperamentCircle } from './temperament-circle';
import { CUSTOM_TEMPERAMENT, octaveOf, stepsOf } from './temperament-steps';
import type { ShownTemperament } from './temperament-steps';
import { TemperamentTable } from './temperament-table';
import { useCustomEdits } from './use-custom-edits';
import type { CustomEdits } from './use-custom-edits';
import { usePlayAll } from './use-play-all';

type ChoiceProps = {
  api: PluginApi;
  choice: TemperamentChoice;
  change: (choice: TemperamentChoice) => void;
};

function ChoiceBoxes({ api, choice, change }: ChoiceProps): ReactNode {
  const key = api.services.get<MusicKeyService>('music.key');
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  return (
    <div className="rbs-tool-row">
      <label className="rbs-tool-row">
        {api.text.find('tuning')}
        <select
          value={choice.name}
          onChange={(event) => {
            change({ ...choice, name: event.target.value });
          }}
        >
          {tuning.temperamentNames().map((name) => (
            <option key={name} value={name}>
              {api.text.find(`temperaments.${name}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="rbs-tool-row">
        {api.text.find('base')}
        <select
          value={choice.base.name}
          onChange={(event) => {
            change({ ...choice, base: { ...choice.base, name: event.target.value } });
          }}
        >
          {BASE_NAMES.map((name) => (
            <option key={name} value={name}>
              {key.pitchWordsInProjectKey(semitonesOfBase({ ...choice.base, name }))}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

type ButtonsProps = {
  api: PluginApi;
  choice: TemperamentChoice;
  player: ReturnType<typeof usePlayAll>;
  toolBlock: BlockId | undefined;
};

function TemperamentButtons({ api, choice, player, toolBlock }: ButtonsProps): ReactNode {
  return (
    <div className="rbs-tool-row">
      <button type="button" aria-pressed={player.isPlaying} onClick={player.togglePlay}>
        {api.text.find(player.isPlaying ? 'stop' : 'playAll')}
      </button>
      <button
        type="button"
        onClick={() => {
          makeTemperamentBlock(api, choice, toolBlock);
        }}
      >
        {api.text.find('makeBlocks')}
      </button>
    </div>
  );
}

type CustomButtonsProps = ChoiceProps & { pickedStep: number | undefined; edit: CustomEdits };

// Any temperament can be the start of a custom one: Edit starts from the one shown.
function EditAsCustomButton({ api, choice, change, edit }: CustomButtonsProps): ReactNode {
  return (
    <button
      type="button"
      onClick={() => {
        if (edit.copyToCustom()) change({ ...choice, name: CUSTOM_TEMPERAMENT });
      }}
    >
      {api.text.find('editAsCustom')}
    </button>
  );
}

function AddAndRemoveButtons({ api, pickedStep, edit }: CustomButtonsProps): ReactNode {
  const canRemove = pickedStep !== undefined && pickedStep > 0;
  return (
    <>
      <button type="button" onClick={edit.addStep}>
        {api.text.find('addStep')}
      </button>
      <button
        type="button"
        disabled={!canRemove}
        onClick={() => {
          if (canRemove) edit.removeStep(pickedStep);
        }}
      >
        {api.text.find('removeStep')}
      </button>
    </>
  );
}

function CustomButtons(props: CustomButtonsProps & { shown: ShownTemperament }): ReactNode {
  const { api, choice, change, shown, edit } = props;
  const isCustom = choice.name === CUSTOM_TEMPERAMENT;
  return (
    <>
      <ScalaButtons
        api={api}
        name={choice.name}
        shown={shown}
        loadScala={edit.loadScala}
        showCustom={() => {
          change({ ...choice, name: CUSTOM_TEMPERAMENT });
        }}
      />
      <div className="rbs-tool-row">
        {isCustom ? <AddAndRemoveButtons {...props} /> : <EditAsCustomButton {...props} />}
      </div>
      {isCustom && (
        <>
          <EqualDivisionForm api={api} stepCount={shown.steps.length} divide={edit.divideEqually} />
          <OctaveForm
            key={shown.octave.ratioText}
            api={api}
            octave={shown.octave}
            changeOctave={edit.changeOctave}
          />
        </>
      )}
      <p role="alert">{edit.isRefused ? api.text.find('refused') : ''}</p>
    </>
  );
}

/** The Temperament tool: see, hear and change each step of a tuning, then write it as a `set-temperament` block. */
export function TemperamentView({ api, toolWindow }: ToolProps): ReactNode {
  useRedrawOnProjectChange(api);
  const [choice, setChoice] = useState(() => readSetupTemperament(api, toolWindow.openedFrom));
  const [pickedStep, setPickedStep] = useState<number | undefined>(undefined);
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const steps = stepsOf(choice.name, tuning);
  const shown = { steps, octave: octaveOf(choice.name, tuning) };
  const baseHz = tuning.baseHertz(choice.name, choice.base);
  const ratios = steps.map((step) => step.ratio);
  const player = usePlayAll(api, { baseHz, ratios, octaveRatio: shown.octave.ratio });
  const edit = useCustomEdits({ api, ...shown, pickedStep, pick: setPickedStep });
  const pick = (index: number) => {
    setPickedStep(index);
    playHertz(api, baseHz * (steps[index]?.ratio ?? 1));
  };
  const change = (changed: TemperamentChoice) => {
    setChoice(changed);
    setPickedStep(undefined);
  };
  const shownStep = player.isPlaying ? player.soundingStep : pickedStep;
  const choiceProps = { api, choice, change };
  const buttonsProps = { api, choice, player, toolBlock: toolWindow.openedFrom };
  const tableEdit = choice.name === CUSTOM_TEMPERAMENT ? edit : undefined;
  const tableProps = { api, steps, base: choice.base, baseHz, pickedStep: shownStep, pick };
  return (
    <div className="rbs-tool-stack">
      <ChoiceBoxes {...choiceProps} />
      <TemperamentButtons {...buttonsProps} />
      <CustomButtons {...choiceProps} pickedStep={pickedStep} edit={edit} shown={shown} />
      <TemperamentCircle
        shown={shown}
        pickedStep={shownStep}
        label={api.text.find('circle')}
        pick={pick}
      />
      <TemperamentTable {...tableProps} edit={tableEdit} />
    </div>
  );
}
