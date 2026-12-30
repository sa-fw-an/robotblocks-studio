import { useState } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine, useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { PluginApi, ToolAction, ToolProps } from '@rbs/plugin-api';
import type { CustomTemperament, MusicKeyService, MusicTuningService } from '../music/services';
import { semitonesOfBase } from './base-pitch';
import { CustomPanel } from './custom-panel';
import { playHertz } from './play-steps';
import { useScalaActions } from './file-actions';
import { makeTemperamentBlock, readSetupTemperament } from './temperament-blocks';
import type { TemperamentChoice } from './temperament-blocks';
import { TemperamentChoices } from './temperament-choices';
import { TemperamentCircle } from './temperament-circle';
import { useNamedActions } from './named-actions';
import { allTemperaments, temperamentWords } from './temperament-names';
import {
  CUSTOM_TEMPERAMENT,
  isEditable,
  octaveOf,
  stepsOf,
  writtenStep,
} from './temperament-steps';
import type { ShownTemperament } from './temperament-steps';
import { TemperamentTable } from './temperament-table';
import './temperament.css';
import { useCustomEdits } from './use-custom-edits';
import type { EditProblem } from './use-custom-edits';
import { usePlayAll } from './use-play-all';
import { usePreview } from './use-preview';

const HERTZ_DECIMALS = 2;

// While the preview holds changes, the tool shows and plays them, not what is saved.
function shownOf(
  name: string,
  tuning: MusicTuningService,
  held: CustomTemperament | undefined,
): ShownTemperament {
  if (held === undefined) return { steps: stepsOf(name, tuning), octave: octaveOf(name, tuning) };
  return { steps: held.ratios.map(writtenStep), octave: writtenStep(held.octave) };
}

// A named temperament an undo took away shows as equal temperament.
function knownChoice(picked: TemperamentChoice, tuning: MusicTuningService): TemperamentChoice {
  return allTemperaments(tuning).includes(picked.name) ? picked : { ...picked, name: 'equal' };
}

// Play all plays the steps shown, up from the base pitch's hertz.
function useStepsPlayer(api: PluginApi, choice: TemperamentChoice, shown: ShownTemperament) {
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const baseHz = tuning.baseHertz(choice.name, choice.base);
  const ratios = shown.steps.map((step) => step.ratio);
  const player = usePlayAll(api, { baseHz, ratios, octaveRatio: shown.octave.ratio });
  return { baseHz, player };
}

/** What the tool shows now: the temperament and base pitch picked, their steps, and the step picked. */
function useTemperament({ api, toolWindow }: ToolProps) {
  const [picked, setChoice] = useState(() => readSetupTemperament(api, toolWindow.openedFrom));
  const [pickedStep, setPickedStep] = useState<number | undefined>(undefined);
  const [isMade, setIsMade] = useState(false);
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const choice = knownChoice(picked, tuning);
  const preview = usePreview(api, choice.name);
  const shown = shownOf(choice.name, tuning, preview.held);
  const { baseHz, player } = useStepsPlayer(api, choice, shown);
  const editSetup = { api, name: choice.name, ...shown, pickedStep, preview };
  const edit = useCustomEdits({ ...editSetup, pick: setPickedStep });
  // Leaving a temperament drops changes that were held, not applied.
  const change = (changed: TemperamentChoice) => {
    preview.discard();
    setChoice(changed);
    setPickedStep(undefined);
    setIsMade(false);
  };
  const pick = (index: number) => {
    setPickedStep(index);
    playHertz(api, baseHz * (shown.steps[index]?.ratio ?? 1));
  };
  const isChangeable = isEditable(choice.name, tuning);
  return {
    choice,
    change,
    pickedStep,
    pick,
    steps: shown.steps,
    shown,
    baseHz,
    player,
    edit,
    preview,
    isChangeable,
    isMade,
    markMade: () => {
      setIsMade(true);
    },
  };
}

type Temperament = ReturnType<typeof useTemperament>;

function playAction(api: PluginApi, { player }: Temperament): ToolAction {
  return {
    name: 'play',
    label: api.text.find(player.isPlaying ? 'stop' : 'playAll'),
    icon: player.isPlaying ? 'stop' : 'play',
    act: player.togglePlay,
  };
}

// The block plays the saved steps, so held changes must be applied or cancelled first.
function makeAction(
  { api, toolWindow }: ToolProps,
  { choice, markMade, preview }: Temperament,
): ToolAction {
  return {
    name: 'makeBlocks',
    label: api.text.find('makeBlocks'),
    icon: 'blocks',
    isDisabled: preview.held !== undefined,
    act: () => {
      makeTemperamentBlock(api, choice, toolWindow.openedFrom);
      markMade();
    },
  };
}

// Any temperament can be the start of a custom one: Edit as custom starts from the one shown.
function editAsCustomAction(api: PluginApi, { choice, change, edit }: Temperament): ToolAction {
  return {
    name: 'editAsCustom',
    label: api.text.find('editAsCustom'),
    icon: 'copy',
    isDisabled: choice.name === CUSTOM_TEMPERAMENT,
    act: () => {
      if (edit.copyToCustom()) change({ ...choice, name: CUSTOM_TEMPERAMENT });
    },
  };
}

function panelHeading(api: PluginApi, name: string): string {
  if (name === CUSTOM_TEMPERAMENT) return api.text.find('customHeading');
  return api.text.find('namedHeading').replace('{name}', name);
}

// The words at the foot: that the block is made, or the temperament, how many steps it has, and the base pitch with its hertz.
function statusWords(api: PluginApi, { choice, steps, baseHz, isMade }: Temperament): string {
  if (isMade) return api.text.find('made');
  const key = api.services.get<MusicKeyService>('music.key');
  return api.text
    .find('status')
    .replace('{temperament}', temperamentWords(api, choice.name))
    .replace('{count}', String(steps.length))
    .replace('{base}', key.pitchWordsInProjectKey(semitonesOfBase(choice.base)))
    .replace('{hertz}', baseHz.toFixed(HERTZ_DECIMALS));
}

// A .scl file that can't be read says so first; else a custom change that was not made says why.
function problemWords(api: PluginApi, scalaProblem: string, problem?: EditProblem): string {
  if (scalaProblem !== '') return scalaProblem;
  return problem === undefined ? '' : api.text.find(problem);
}

// The circle beside the table of steps; while Play all plays, both mark the step sounding.
function StepsShown({ api, temperament }: { api: PluginApi; temperament: Temperament }): ReactNode {
  const { choice, pickedStep, pick, steps, shown, player, edit, isChangeable } = temperament;
  const shownStep = player.isPlaying ? player.soundingStep : pickedStep;
  return (
    <div className="temperament-split">
      <TemperamentCircle
        shown={shown}
        pickedStep={shownStep}
        label={api.text.find('circle')}
        pick={pick}
        stepLabel={(step) => api.text.find('moveStep').replace('{number}', String(step))}
        move={isChangeable ? edit.changeCents : undefined}
      />
      <div className="temperament-table-scroll">
        <TemperamentTable
          api={api}
          steps={steps}
          base={choice.base}
          baseHz={temperament.baseHz}
          pickedStep={shownStep}
          pick={pick}
          edit={isChangeable ? edit : undefined}
        />
      </div>
    </div>
  );
}

type BodyProps = {
  api: PluginApi;
  temperament: Temperament;
  scala: ReturnType<typeof useScalaActions>;
};

// The lists, what went wrong, the circle and table, and the changes the tool can make.
function TemperamentBody({ api, temperament, scala }: BodyProps): ReactNode {
  const { choice, change, pickedStep, shown, edit, preview, isChangeable } = temperament;
  return (
    <div className="rbs-tool-recipe-body temperament-body">
      <TemperamentChoices api={api} choice={choice} change={change} />
      {scala.picker}
      <p role="alert" className="temperament-problem">
        {problemWords(api, scala.problem, edit.problem)}
      </p>
      <StepsShown temperament={temperament} api={api} />
      {isChangeable && (
        <CustomPanel
          api={api}
          shown={shown}
          pickedStep={pickedStep}
          edit={edit}
          preview={preview}
          heading={panelHeading(api, choice.name)}
        />
      )}
    </div>
  );
}

/** The Temperament tool: see, hear and change each step of a tuning, then write it as a `set-temperament` block. */
export function TemperamentView(props: ToolProps): ReactNode {
  const { api } = props;
  useRedrawOnProjectChange(api);
  const temperament = useTemperament(props);
  const { choice, change, shown, edit, isChangeable } = temperament;
  const scala = useScalaActions({
    api,
    name: choice.name,
    shown,
    loadScala: edit.loadScala,
    // A file loaded while a temperament the tool can't change is shown goes into the custom one.
    showCustom: () => {
      if (!isChangeable) change({ ...choice, name: CUSTOM_TEMPERAMENT });
    },
  });
  const named = useNamedActions({ api, choice, shown, change });
  const more = [
    editAsCustomAction(api, temperament),
    named.newAction,
    named.renameAction,
    scala.load,
    scala.save,
    scala.saveJson,
  ];
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={playAction(api, temperament)}
        others={[makeAction(props, temperament)]}
        more={{ label: api.text.find('more'), items: more }}
      />
      <TemperamentBody api={api} temperament={temperament} scala={scala} />
      {named.dialog}
      <ToolStatusLine words={statusWords(api, temperament)} />
    </div>
  );
}
