import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { MusicModesService, NamedMode } from '../music/services';
import {
  clearSteps,
  findModeName,
  invertSteps,
  rotateSteps,
  stepsOfSemitones,
  toggleStep,
} from './mode-pattern';
import type { ModeSteps } from './mode-pattern';
import { playStep } from './play-mode';
import { ModeWheelPicture } from './mode-wheel-picture';
import { makeModeBlocks, useModeSteps, usePlayMode } from './use-mode-wheel';

const DEFAULT_NAME = 'custom';

type ModeState = ReturnType<typeof useModeSteps>;
type Player = ReturnType<typeof usePlayMode>;

// The wheel's changes, each by the key of its words: it makes the next steps from the steps now.
const CHANGES: { key: string; next: (steps: ModeSteps) => boolean[] }[] = [
  { key: 'rotateLeft', next: (steps) => rotateSteps(steps, -1) },
  { key: 'rotateRight', next: (steps) => rotateSteps(steps, 1) },
  { key: 'invert', next: invertSteps },
  { key: 'clear', next: clearSteps },
];

function ModeButtons({ api, mode, player }: { api: PluginApi; mode: ModeState; player: Player }) {
  return (
    <div role="toolbar" aria-label={api.text.find('title')} className="rbs-tool-row">
      <button type="button" aria-pressed={player.isPlaying} onClick={player.togglePlay}>
        {api.text.find(player.isPlaying ? 'stop' : 'play')}
      </button>
      {CHANGES.map(({ key, next }) => (
        <button
          key={key}
          type="button"
          onClick={() => {
            mode.change(next(mode.steps));
          }}
        >
          {api.text.find(key)}
        </button>
      ))}
      <button type="button" disabled={!mode.canUndo} onClick={mode.undo}>
        {api.text.find('undo')}
      </button>
    </div>
  );
}

type ModePickerProps = {
  api: PluginApi;
  modes: readonly NamedMode[];
  modeName: string | undefined;
  load: (mode: NamedMode) => void;
};

// The mode list: picking a mode sets the wheel to it, as one change Undo takes back.
function ModePicker({ api, modes, modeName, load }: ModePickerProps): ReactNode {
  return (
    <label className="rbs-tool-row">
      {api.text.find('loadMode')}
      <select
        value={modeName ?? ''}
        onChange={(event) => {
          const picked = modes.find((mode) => mode.name === event.target.value);
          if (picked !== undefined) load(picked);
        }}
      >
        <option value="" disabled>
          {api.text.find('custom')}
        </option>
        {modes.map(({ name }) => (
          <option key={name} value={name}>
            {api.text.find(`modes.${name}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

function MakeModeForm({ api, make }: { api: PluginApi; make: (name: string) => void }): ReactNode {
  const [name, setName] = useState(DEFAULT_NAME);
  return (
    <form
      className="rbs-tool-row"
      onSubmit={(event) => {
        event.preventDefault();
        make(name.trim() === '' ? DEFAULT_NAME : name.trim());
      }}
    >
      <label className="rbs-tool-row">
        {api.text.find('name')}
        <input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
      </label>
      <button type="submit">{api.text.find('makeBlocks')}</button>
    </form>
  );
}

/** The Mode wheel tool: turn the 12 steps of the octave on and off, hear the mode, and write it as a `define-mode` block. */
export function ModeWheelView({ api, toolWindow }: ToolProps): ReactNode {
  const mode = useModeSteps(api, toolWindow);
  const player = usePlayMode(api, mode.steps);
  const modes = api.services.get<MusicModesService>('music.modes').listModes();
  const modeName = findModeName(mode.steps, modes);
  return (
    <div className="rbs-tool-stack">
      <ModeButtons api={api} mode={mode} player={player} />
      <ModePicker
        api={api}
        modes={modes}
        modeName={modeName}
        load={(picked) => {
          mode.change(stepsOfSemitones(picked.semitones));
        }}
      />
      <ModeWheelPicture
        steps={mode.steps}
        playingStep={player.playingStep}
        label={api.text.find('wheel')}
        modeName={api.text.find(modeName === undefined ? 'custom' : `modes.${modeName}`)}
        toggle={(step) => {
          // The tonic always stays in the mode, so pressing it is no change to undo.
          if (step === 0) return;
          if (mode.steps[step] !== true) playStep(api, step);
          mode.change(toggleStep(mode.steps, step));
        }}
      />
      <MakeModeForm
        api={api}
        make={(name) => {
          makeModeBlocks(api, mode.steps, name, toolWindow.openedFrom);
          toolWindow.setUnsavedWork(false);
        }}
      />
    </div>
  );
}
