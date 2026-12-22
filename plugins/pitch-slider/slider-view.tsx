import { useState } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolAction, ToolProps } from '@rbs/plugin-api';
import { SliderColumn } from './slider-column';
import { restoreSliders, slidersToSave } from './saved-sliders';
import { readStartingFrequencies, saveFrequencies } from './slider-blocks';
import './pitch-slider.css';
import { useSliderPlayer } from './use-slider-player';

type Player = ReturnType<typeof useSliderPlayer>;

// While the sliders sound, the main action stops them.
function playAction(api: PluginApi, player: Player, frequencies: readonly number[]): ToolAction {
  const word = player.isPlaying ? 'stop' : 'play';
  const playOrStop = () => {
    if (player.isPlaying) player.stop();
    else player.play(frequencies);
  };
  return { name: 'play', label: api.text.find(word), icon: word, act: playOrStop };
}

function saveAction(
  { api, toolWindow }: ToolProps,
  frequencies: readonly number[],
  setIsMade: (isMade: boolean) => void,
): ToolAction {
  return {
    name: 'save',
    label: api.text.find('save'),
    icon: 'blocks',
    act: () => {
      saveFrequencies(api, frequencies, toolWindow.openedFrom);
      setIsMade(true);
    },
  };
}

// The words at the foot: which slider sounds while Play plays, that the action is made, or how to move the sliders.
function statusWords(api: PluginApi, soundingIndex: number | undefined, isMade: boolean): string {
  if (soundingIndex !== undefined) {
    return api.text.find('playingStatus').replace('{number}', String(soundingIndex + 1));
  }
  return api.text.find(isMade ? 'made' : 'hint');
}

/** The Pitch Slider: a slider for each hertz block, to hear frequencies and save them as notes. */
export function SliderView(props: ToolProps): ReactNode {
  const { api, toolWindow } = props;
  const [startingFrequencies] = useState(() => readStartingFrequencies(api, toolWindow.openedFrom));
  const [frequencies, setFrequencies] = useState(() =>
    restoreSliders(toolWindow.savedWork, startingFrequencies),
  );
  const [isMade, setIsMade] = useState(false);
  const player = useSliderPlayer(api);
  const setFrequency = (index: number, hz: number) => {
    const changed = frequencies.map((old, place) => (place === index ? hz : old));
    setFrequencies(changed);
    setIsMade(false);
    toolWindow.saveWork(slidersToSave(changed, startingFrequencies));
  };
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={playAction(api, player, frequencies)}
        others={[saveAction(props, frequencies, setIsMade)]}
      />
      <div className="rbs-tool-recipe-body pitch-slider-body">
        {frequencies.map((hz, index) => (
          <SliderColumn
            key={index}
            api={api}
            number={index + 1}
            hz={hz}
            startingHz={startingFrequencies[index] ?? hz}
            isSounding={player.soundingIndex === index}
            setHz={(changed) => {
              setFrequency(index, changed);
            }}
          />
        ))}
      </div>
      <ToolStatusLine words={statusWords(api, player.soundingIndex, isMade)} />
    </div>
  );
}
