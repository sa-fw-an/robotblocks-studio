import { Dropdown } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import { changeSettings } from '../player';
import type { Player, PlaySettings } from '../player';
import { SPEEDS } from '../saved-settings';
import type { SongPart } from '../song';
import type { MidiState } from './use-midi-piano';

const PERCENT = 100;

type SettingsProps = {
  api: PluginApi;
  player: Player;
  parts: readonly SongPart[];
  // The stack of the part being played.
  stack: string;
  choosePart: (stack: string) => void;
  save: (settings: PlaySettings) => void;
  midi: { state: MidiState; connect: () => Promise<void> };
};

// A part goes by its Start's name. With none it goes by its number, and with a name another part has too, by both.
function partOptions(api: PluginApi, parts: readonly SongPart[]) {
  return parts.map(({ stack, name }, index) => {
    const number = api.text.find('partNumber').replace('{number}', String(index + 1));
    const isShared = parts.some((other) => other.stack !== stack && other.name === name);
    const fullName = isShared ? `${name} (${number})` : name;
    return { value: stack, label: name === '' ? number : fullName };
  });
}

function PartChoice({ api, parts, stack, choosePart }: SettingsProps): ReactNode {
  if (parts.length < 2) return null;
  const options = partOptions(api, parts);
  return (
    <label className="play-along-field">
      {api.text.find('part')}
      <Dropdown
        {...{ label: api.text.find('part'), options, value: stack }}
        onChange={choosePart}
      />
    </label>
  );
}

type ToggleProps = { words: string; isOn: boolean; press: () => void };

function Toggle({ words, isOn, press }: ToggleProps): ReactNode {
  return (
    <button type="button" className="play-along-toggle" aria-pressed={isOn} onClick={press}>
      {words}
    </button>
  );
}

function MidiButton({ api, midi }: SettingsProps): ReactNode {
  if (midi.state === 'missing') return null;
  if (midi.state === 'on')
    return <span className="play-along-note">{api.text.find('midi.on')}</span>;
  return (
    <button type="button" onClick={() => void midi.connect()}>
      {api.text.find('midi.connect')}
    </button>
  );
}

type ChangeProps = SettingsProps & { change: (changed: Partial<PlaySettings>) => void };

function SpeedChoice({ api, player, change }: ChangeProps): ReactNode {
  const words = api.text.find('speed');
  const options = SPEEDS.map((speed) => ({
    value: String(speed),
    label: api.text.find(`speeds.${String(speed * PERCENT)}`),
  }));
  return (
    <label className="play-along-field">
      {words}
      <Dropdown
        {...{ label: words, options, value: String(player.settings.speed) }}
        onChange={(speed) => {
          change({ speed: Number(speed) });
        }}
      />
    </label>
  );
}

/** The few choices: which part, how fast, a song that waits, hearing the own part, and a MIDI piano. */
export function SettingsRow(props: SettingsProps): ReactNode {
  const { api, player, save } = props;
  const { isWaitMode, isPartHeard } = player.settings;
  const change = (changed: Partial<PlaySettings>) => {
    const next = { ...player.settings, ...changed };
    changeSettings(player, next);
    save(next);
  };
  return (
    <div className="play-along-settings">
      <PartChoice {...props} />
      <SpeedChoice {...{ ...props, change }} />
      <Toggle
        words={api.text.find('waitForMe')}
        isOn={isWaitMode}
        press={() => {
          change({ isWaitMode: !isWaitMode });
        }}
      />
      <Toggle
        words={api.text.find('hearMyPart')}
        isOn={isPartHeard}
        press={() => {
          change({ isPartHeard: !isPartHeard });
        }}
      />
      <MidiButton {...props} />
    </div>
  );
}
