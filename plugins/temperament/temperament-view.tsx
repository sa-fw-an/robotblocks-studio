import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { BASE_NAMES, baseHertz } from './base-pitch';
import { playHertz } from './play-steps';
import { makeTemperamentBlock, readSetupTemperament } from './temperament-blocks';
import type { TemperamentChoice } from './temperament-blocks';
import { TemperamentCircle } from './temperament-circle';
import { TEMPERAMENT_NAMES, stepsOf } from './temperament-steps';
import { TemperamentTable } from './temperament-table';
import { usePlayAll } from './use-play-all';

const TOOL_STYLE: CSSProperties = { display: 'grid', gap: 12, padding: 12 };
const ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
  alignItems: 'center',
};

type ChoiceProps = {
  api: PluginApi;
  choice: TemperamentChoice;
  change: (choice: TemperamentChoice) => void;
};

function ChoiceBoxes({ api, choice, change }: ChoiceProps): ReactNode {
  return (
    <div style={ROW_STYLE}>
      <label style={ROW_STYLE}>
        {api.text.find('tuning')}
        <select
          value={choice.name}
          onChange={(event) => {
            change({ ...choice, name: event.target.value });
          }}
        >
          {TEMPERAMENT_NAMES.map((name) => (
            <option key={name} value={name}>
              {api.text.find(`temperaments.${name}`)}
            </option>
          ))}
        </select>
      </label>
      <label style={ROW_STYLE}>
        {api.text.find('base')}
        <select
          value={choice.base.name}
          onChange={(event) => {
            change({ ...choice, base: { ...choice.base, name: event.target.value } });
          }}
        >
          {BASE_NAMES.map((name) => (
            <option key={name} value={name}>
              {`${name.replace('#', '♯')}${String(choice.base.octave)}`}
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
};

function TemperamentButtons({ api, choice, player }: ButtonsProps): ReactNode {
  return (
    <div style={ROW_STYLE}>
      <button type="button" aria-pressed={player.isPlaying} onClick={player.togglePlay}>
        {api.text.find(player.isPlaying ? 'stop' : 'playAll')}
      </button>
      <button
        type="button"
        onClick={() => {
          makeTemperamentBlock(api, choice);
        }}
      >
        {api.text.find('makeBlocks')}
      </button>
    </div>
  );
}

/** The Temperament tool: see and hear each step of a tuning, with its ratio and cents, then write it as a `set-temperament` block. */
export function TemperamentView({ api, toolWindow }: ToolProps): ReactNode {
  const [choice, setChoice] = useState(() => readSetupTemperament(api, toolWindow.openedFrom));
  const [pickedStep, setPickedStep] = useState<number | undefined>(undefined);
  const steps = stepsOf(choice.name);
  const baseHz = baseHertz(choice.base);
  const player = usePlayAll(
    api,
    baseHz,
    steps.map((step) => step.ratio),
  );
  const pick = (index: number) => {
    setPickedStep(index);
    playHertz(api, baseHz * (steps[index]?.ratio ?? 1));
  };
  const change = (changed: TemperamentChoice) => {
    setChoice(changed);
    setPickedStep(undefined);
  };
  const shownStep = player.isPlaying ? player.soundingStep : pickedStep;
  const tableProps = { api, steps, base: choice.base, baseHz, pickedStep: shownStep, pick };
  return (
    <div style={TOOL_STYLE}>
      <ChoiceBoxes api={api} choice={choice} change={change} />
      <TemperamentButtons api={api} choice={choice} player={player} />
      <TemperamentCircle
        steps={steps}
        pickedStep={shownStep}
        label={api.text.find('circle')}
        pick={pick}
      />
      <TemperamentTable {...tableProps} />
    </div>
  );
}
