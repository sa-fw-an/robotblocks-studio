import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MixedStack, MusicMixerService } from '../music/services';
import type { TurtleService } from '../turtle/services';
import { VolumeSlider } from './volume-slider';

type StackRowProps = { api: PluginApi; mixer: MusicMixerService; mixed: MixedStack; name: string };

function StackName({ api, mixed, name }: Omit<StackRowProps, 'mixer'>): ReactNode {
  const picture = api.services.find<TurtleService>('turtle')?.picture(mixed.place);
  return (
    <button
      type="button"
      className="rbs-tool-quiet mixer-name"
      aria-label={api.text.find('showBlocks').replace('{name}', () => name)}
      title={name}
      onClick={() => {
        api.tools.showBlock(mixed.stack);
      }}
    >
      {picture !== undefined && <img className="mixer-turtle" src={picture} role="presentation" />}
      <span dir="auto">{name}</span>
    </button>
  );
}

type SoundSwitchProps = {
  api: PluginApi;
  choice: 'mute' | 'solo';
  name: string;
  isOn: boolean;
  press: () => void;
};

function SoundSwitch({ api, choice, name, isOn, press }: SoundSwitchProps): ReactNode {
  const label = api.text.find(`${choice}Of`).replace('{name}', () => name);
  return (
    <button
      type="button"
      className="rbs-tool-toggle"
      aria-label={label}
      aria-pressed={isOn}
      onClick={press}
    >
      {api.text.find(choice)}
    </button>
  );
}

/** One stack of the mix: its turtle and name, its volume over its level, Mute and Solo. */
export function StackRow({ api, mixer, mixed, name }: StackRowProps): ReactNode {
  const { stack, volume, isMuted, isSoloed, isSilent } = mixed;
  const volumeWords = api.text.find('volumeOf').replace('{name}', () => name);
  return (
    <li className="mixer-row" aria-label={name} data-silent={isSilent || undefined}>
      <StackName {...{ api, mixed, name }} />
      <div className="mixer-volume">
        <VolumeSlider mixer={mixer} label={volumeWords} stack={stack} volume={volume} />
        <div className="mixer-level" data-level-of={stack} aria-hidden="true" />
      </div>
      <div className="mixer-switches">
        <SoundSwitch
          {...{ api, name }}
          choice="mute"
          isOn={isMuted}
          press={() => {
            mixer.toggleMute(stack);
          }}
        />
        <SoundSwitch
          {...{ api, name }}
          choice="solo"
          isOn={isSoloed}
          press={() => {
            mixer.toggleSolo(stack);
          }}
        />
      </div>
    </li>
  );
}
