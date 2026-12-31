import { useState } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine, useToolPlayer } from '@rbs/plugin-api';
import type { PluginApi, ToolAction, ToolProps } from '@rbs/plugin-api';
import type { MusicModesService, MusicWordsService } from '../music/services';
import { gapsOf } from './mode-files';
import { clearSteps, findModeName, toggleStep } from './mode-pattern';
import type { ModeSteps } from './mode-pattern';
import { findOwnMode } from './own-modes';
import { playMode, playStep } from './play-mode';
import { ModeWheelPicture } from './mode-wheel-picture';
import { useModeShare } from './mode-share';
import { ModeWheelSide } from './mode-wheel-side';
import './mode-wheel.css';
import { makeModeBlocks, useModeSteps } from './use-mode-wheel';
import { listRatioTunings, modesOf, stepNamesOf, temperamentOf } from './wheel-tunings';

const DEFAULT_NAME = 'custom';

type ModeState = ReturnType<typeof useModeSteps>;

function otherActions(
  props: ToolProps,
  mode: ModeState,
  name: string,
  markMade: () => void,
): ToolAction[] {
  const { api, toolWindow } = props;
  const temperament = temperamentOf(api, mode.mode);
  const undo: ToolAction = {
    name: 'undo',
    label: api.text.find('undo'),
    icon: 'undo',
    isDisabled: !mode.canUndo,
    act: mode.undo,
  };
  const make: ToolAction = {
    name: 'makeBlocks',
    label: api.text.find('makeBlocks'),
    icon: 'blocks',
    isDisabled: temperament === undefined,
    act: () => {
      if (temperament === undefined) return;
      const modeName = name.trim() === '' ? DEFAULT_NAME : name.trim();
      const stepNames = stepNamesOf(api, mode.mode);
      makeModeBlocks(
        api,
        { steps: mode.steps, name: modeName, temperament, stepNames },
        toolWindow.openedFrom,
      );
      markMade();
    },
  };
  // Make blocks comes first, then Undo, as in every tool with its own Undo.
  return [make, undo];
}

function clearAction(api: PluginApi, mode: ModeState): ToolAction {
  return {
    name: 'clear',
    label: api.text.find('clear'),
    icon: 'trash',
    act: () => {
      mode.change(clearSteps(mode.steps.length));
    },
  };
}

// Turning a step on plays it. The tonic always stays in the mode, so pressing it is no change to undo.
function toggleOnWheel(api: PluginApi, mode: ModeState, step: number): void {
  if (step === 0) return;
  if (mode.steps[step] !== true) playStep(api, mode.mode, step);
  mode.change(toggleStep(mode.steps, step));
}

function statusWords(api: PluginApi, steps: ModeSteps, modeWords: string, isMade: boolean): string {
  if (isMade) return api.text.find('made');
  return api.text
    .find('status')
    .replace('{count}', String(steps.filter(Boolean).length))
    .replace('{gaps}', gapsOf(steps).join(' '))
    .replace('{mode}', () => modeWords);
}

// Everything the wheel shows: its mode and its undo, the player, the name to write, the named modes, and sharing.
function useModeWheel({ api, toolWindow }: ToolProps) {
  const mode = useModeSteps(api, toolWindow);
  const player = useToolPlayer();
  const [name, setName] = useState(DEFAULT_NAME);
  const [madeSteps, setMadeSteps] = useState<ModeSteps>();
  const modes = modesOf(api, mode.mode);
  const modeName = findModeName(mode.steps, modes);
  const ownName = findOwnMode(mode.ownModes, mode.mode)?.name ?? api.text.find('custom');
  const words = api.services.get<MusicWordsService>('music.words');
  const modeWords = modeName === undefined ? ownName : words.modeWords(modeName);
  const share = useModeShare({
    api,
    name: modeName ?? name,
    mode: mode.mode,
    load: (file) => {
      mode.retune(file.mode);
      setName(file.name);
    },
  });
  const togglePlay = () => {
    if (player.isPlaying) player.stop();
    else player.play((showStep) => playMode(api, mode.mode, showStep));
  };
  // The made words stay until the steps change, since every change makes a new list of steps.
  const isMade = madeSteps === mode.steps;
  const markMade = () => {
    setMadeSteps(mode.steps);
  };
  return {
    ...{ mode, player, togglePlay, name, setName, modes, modeName, modeWords },
    ...{ share, isMade, markMade },
  };
}

// Music plays a mode only in its own temperaments, so equal steps it has none for can't become blocks.
function noBlocksWords(api: PluginApi): string {
  const equal = api.services.get<MusicModesService>('music.modes').listEqualTemperaments();
  const counts = equal.map((found) => String(found.stepsPerOctave)).join(', ');
  return api.text.find('noTemperament').replace('{counts}', counts);
}

type Wheel = ReturnType<typeof useModeWheel>;

function playAction(api: PluginApi, { player, togglePlay }: Wheel): ToolAction {
  return {
    name: 'play',
    label: api.text.find(player.isPlaying ? 'stop' : 'play'),
    icon: player.isPlaying ? 'stop' : 'play',
    act: togglePlay,
  };
}

// What went wrong with a file, and why Make blocks is off when it is.
function WheelNotes({ api, wheel }: { api: PluginApi; wheel: Wheel }): ReactNode {
  return (
    <>
      <p role="alert" className="mode-wheel-problem">
        {wheel.share.problem}
      </p>
      {temperamentOf(api, wheel.mode.mode) === undefined && (
        <p className="mode-wheel-hint mode-wheel-note">{noBlocksWords(api)}</p>
      )}
    </>
  );
}

/** The Mode wheel tool: turn the steps of the octave (5 to 55 equal steps, or a tuning made of ratios) on and off, hear the mode, and write it as a `define-mode` block. */
export function ModeWheelView(props: ToolProps): ReactNode {
  const { api } = props;
  const wheel = useModeWheel(props);
  const { mode, player, name, setName, modes, modeName, modeWords, share, isMade } = wheel;
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={playAction(api, wheel)}
        others={otherActions(props, mode, name, wheel.markMade)}
        more={{ label: api.text.find('more'), items: [clearAction(api, mode), ...share.items] }}
      />
      <div className="rbs-tool-recipe-body mode-wheel-body">
        {share.picker}
        <WheelNotes api={api} wheel={wheel} />
        <ModeWheelPicture
          steps={mode.steps}
          stepNames={stepNamesOf(api, mode.mode)}
          playingStep={player.step}
          label={api.text.find('wheel')}
          modeName={modeWords}
          toggle={(step) => {
            toggleOnWheel(api, mode, step);
          }}
        />
        <ModeWheelSide
          api={api}
          mode={mode}
          modes={modes}
          ratioTunings={listRatioTunings(api)}
          modeName={modeName}
          name={name}
          setName={setName}
        />
      </div>
      <ToolStatusLine words={statusWords(api, mode.steps, modeWords, isMade)} />
    </div>
  );
}
