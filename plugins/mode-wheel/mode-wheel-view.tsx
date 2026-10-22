import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { clearSteps, findModeName, invertSteps, rotateSteps, toggleStep } from './mode-pattern';
import type { ModeSteps } from './mode-pattern';
import { playStep } from './play-mode';
import { ModeWheelPicture } from './mode-wheel-picture';
import { makeModeBlocks, useModeSteps, usePlayMode } from './use-mode-wheel';

const TOOL_STYLE: CSSProperties = { display: 'grid', gap: 12, padding: 12 };
const ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
  alignItems: 'center',
};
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
    <div role="toolbar" aria-label={api.text.find('title')} style={ROW_STYLE}>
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

function MakeModeForm({ api, make }: { api: PluginApi; make: (name: string) => void }): ReactNode {
  const [name, setName] = useState(DEFAULT_NAME);
  return (
    <form
      style={ROW_STYLE}
      onSubmit={(event) => {
        event.preventDefault();
        make(name.trim() === '' ? DEFAULT_NAME : name.trim());
      }}
    >
      <label style={ROW_STYLE}>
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
  const modeName = findModeName(mode.steps);
  return (
    <div style={TOOL_STYLE}>
      <ModeButtons api={api} mode={mode} player={player} />
      <ModeWheelPicture
        steps={mode.steps}
        playingStep={player.playingStep}
        label={api.text.find('wheel')}
        modeName={api.text.find(modeName === undefined ? 'custom' : `modes.${modeName}`)}
        toggle={(step) => {
          if (mode.steps[step] !== true) playStep(api, step);
          mode.change(toggleStep(mode.steps, step));
        }}
      />
      <MakeModeForm
        api={api}
        make={(name) => {
          makeModeBlocks(api, mode.steps, name);
          toolWindow.setUnsavedWork(false);
        }}
      />
    </div>
  );
}
