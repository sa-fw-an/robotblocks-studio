import { useRef } from 'react';
import type { ReactNode } from 'react';
import { Icon, ToolActions, ToolStatusLine, useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { MixedStack, MusicMixerService } from '../music/services';
import { StackRow } from './stack-row';
import { nameStacks } from './stack-names';
import { useIsPlaying } from './use-is-playing';
import { useLevels } from './use-levels';
import { VolumeSlider } from './volume-slider';
import './mixer.css';

function NoStacks({ api }: { api: PluginApi }): ReactNode {
  return (
    <div className="rbs-tool-empty">
      <Icon name="sliderRows" />
      <p>{api.text.find('noStacks')}</p>
    </div>
  );
}

function SongRow({ api, mixer }: { api: PluginApi; mixer: MusicMixerService }): ReactNode {
  const words = api.text.find('song');
  return (
    <div className="mixer-row mixer-song">
      <span className="mixer-name">
        <Icon name="speaker" />
        <span>{words}</span>
      </span>
      <div className="mixer-volume">
        <VolumeSlider
          mixer={mixer}
          label={api.text.find('volumeOf').replace('{name}', words)}
          stack={null}
          volume={mixer.songVolume()}
        />
      </div>
    </div>
  );
}

function PlayOrStop({ api, hasStacks }: { api: PluginApi; hasStacks: boolean }): ReactNode {
  const isPlaying = useIsPlaying(api);
  const play = {
    name: 'play',
    label: api.text.find('play'),
    icon: 'play' as const,
    isDisabled: !hasStacks,
    act: () => void api.tools.play(),
  };
  const stop = {
    name: 'stop',
    label: api.text.find('stop'),
    icon: 'stop' as const,
    act: () => {
      api.tools.stop();
    },
  };
  return <ToolActions main={isPlaying ? stop : play} />;
}

function statusWords(api: PluginApi, stacks: readonly MixedStack[]): string {
  if (stacks.length === 0) return api.text.find('status.none');
  const heard = stacks.filter((mixed) => !mixed.isSilent).length;
  if (heard === stacks.length) return api.text.find('status.all');
  return api.text
    .find(stacks.some((mixed) => mixed.isSoloed) ? 'status.solo' : 'status.muted')
    .replace('{heard}', String(heard))
    .replace('{count}', String(stacks.length));
}

/** The Mixer tool: a volume, a level, Mute and Solo for each stack that makes a sound, and the whole song's volume. */
export function MixerView({ api }: ToolProps): ReactNode {
  useRedrawOnProjectChange(api);
  const boxRef = useRef<HTMLDivElement>(null);
  useLevels(api, boxRef);
  const mixer = api.services.get<MusicMixerService>('music.mixer');
  const stacks = mixer.listStacks();
  const names = nameStacks(stacks, (key) => api.text.find(key));
  return (
    <div className="rbs-tool-recipe">
      <PlayOrStop api={api} hasStacks={stacks.length > 0} />
      <div ref={boxRef} className="rbs-tool-recipe-body">
        {stacks.length === 0 ? (
          <NoStacks api={api} />
        ) : (
          <div className="mixer">
            <SongRow api={api} mixer={mixer} />
            <ul className="mixer-rows" aria-label={api.text.find('stacks')}>
              {stacks.map((mixed) => (
                <StackRow
                  key={mixed.stack}
                  {...{ api, mixer, mixed }}
                  name={names.get(mixed.stack) ?? ''}
                />
              ))}
            </ul>
          </div>
        )}
      </div>
      <ToolStatusLine words={statusWords(api, stacks)} />
    </div>
  );
}
