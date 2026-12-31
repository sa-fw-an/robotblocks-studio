import type { ReactNode } from 'react';
import { Dropdown, ToolChoices } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { ModeInSteps, MusicWordsService } from '../music/services';
import { invertSteps, rotateSteps, stepsOfOffsets } from './mode-pattern';
import type { ModeSteps } from './mode-pattern';
import { findOwnMode } from './own-modes';
import { OwnModes } from './own-modes-list';
import { TuningPicker } from './tuning-picker';
import type { useModeSteps } from './use-mode-wheel';

// The modes learners reach for most, as chips; the list below holds every mode.
const QUICK_MODES = [
  'major',
  'minor',
  'dorian',
  'mixolydian',
  'major-pentatonic',
  'minor-pentatonic',
];

// The wheel's changes, each by the key of its words: it makes the next steps from the steps now.
const CHANGES: { key: string; next: (steps: ModeSteps) => boolean[] }[] = [
  { key: 'rotateLeft', next: (steps) => rotateSteps(steps, -1) },
  { key: 'rotateRight', next: (steps) => rotateSteps(steps, 1) },
  { key: 'invert', next: invertSteps },
];

type SideProps = {
  api: PluginApi;
  mode: ReturnType<typeof useModeSteps>;
  modes: readonly ModeInSteps[];
  ratioTunings: readonly string[];
  modeName: string | undefined;
  name: string;
  setName: (name: string) => void;
};

// Picking a mode, from the chips or the list, sets the wheel to it, as one change Undo takes back.
function ModePicker({ api, modes, modeName, mode }: SideProps): ReactNode {
  const load = (name: string) => {
    const picked = modes.find((found) => found.name === name);
    if (picked !== undefined) mode.change(stepsOfOffsets(picked.steps, picked.stepsPerOctave));
  };
  const quick = QUICK_MODES.filter((name) => modes.some((mode) => mode.name === name));
  const loadLabel = api.text.find('loadMode');
  const words = api.services.get<MusicWordsService>('music.words');
  // A wheel set by hand matches no mode: it shows as Custom, which loads nothing.
  const modeOptions = modes.map(({ name }) => ({ value: name, label: words.modeWords(name) }));
  return (
    <section className="rbs-tool-section">
      <h3 className="rbs-tool-heading">{api.text.find('mode')}</h3>
      <ToolChoices
        label={api.text.find('mode')}
        choices={quick.map((name) => ({ value: name, label: words.modeWords(name) }))}
        chosen={modeName ?? ''}
        onChoose={load}
      />
      <label className="rbs-tool-field">
        {loadLabel}
        <Dropdown
          label={loadLabel}
          options={[{ value: '', label: api.text.find('custom') }, ...modeOptions]}
          value={modeName ?? ''}
          onChange={load}
        />
      </label>
    </section>
  );
}

function ChangeButtons({ api, mode }: SideProps): ReactNode {
  return (
    <section className="rbs-tool-section">
      <h3 className="rbs-tool-heading">{api.text.find('changeIt')}</h3>
      <div className="rbs-tool-row">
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
      </div>
      <p className="mode-wheel-hint">{api.text.find('hint')}</p>
    </section>
  );
}

/** The controls beside the wheel: pick the tuning and a mode, turn or invert it, and name it, for Make blocks and to save it. */
export function ModeWheelSide(props: SideProps): ReactNode {
  const { api, mode, name, setName } = props;
  return (
    <div className="mode-wheel-side">
      <TuningPicker api={api} wheel={mode} modes={props.modes} ratioTunings={props.ratioTunings} />
      <ModePicker {...props} />
      <ChangeButtons {...props} />
      <OwnModes
        api={api}
        mode={mode.mode}
        ownModes={mode.ownModes}
        shown={findOwnMode(mode.ownModes, mode.mode)}
        name={name}
        setName={setName}
        change={mode.changeOwnModes}
        load={(own) => {
          mode.retune({ steps: own.steps, tuning: own.tuning });
          setName(own.name);
        }}
      />
    </div>
  );
}
