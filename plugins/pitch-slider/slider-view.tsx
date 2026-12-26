import type { ReactNode } from 'react';
import { ToolActions, ToolChoices, ToolStatusLine, useUnsavedWork } from '@rbs/plugin-api';
import type { PluginApi, ToolAction, ToolProps } from '@rbs/plugin-api';
import { STEP_CHOICES } from './frequencies';
import { RecordedSlides } from './recorded-slides';
import { recordingPreview } from './slide-blocks';
import { slidersPreview } from './slider-blocks';
import { SliderColumn } from './slider-column';
import { beatSeconds } from './slider-tones';
import './pitch-slider.css';
import { usePitchSlider } from './use-pitch-slider';
import type { PitchSlider } from './use-pitch-slider';
import { useSlideRecorder } from './use-slide-recorder';
import { useSliderPlayer } from './use-slider-player';
import type { SliderPlayer } from './use-slider-player';

const SIXTEENTH_BEATS = 0.25;

type Recorder = ReturnType<typeof useSlideRecorder>;

// While anything plays, the main action stops it.
function playAction(api: PluginApi, player: SliderPlayer, slider: PitchSlider): ToolAction {
  const word = player.playing === undefined ? 'play' : 'stop';
  const playOrStop = () => {
    if (player.playing === undefined) {
      player.play('sliders', slidersPreview(api, slider.frequencies));
    } else player.stop();
  };
  return { name: 'play', label: api.text.find(word), icon: word, act: playOrStop };
}

function otherActions(api: PluginApi, recorder: Recorder, slider: PitchSlider): ToolAction[] {
  const { isRecording, toggleRecording } = recorder;
  const recordWords = api.text.find(isRecording ? 'stopRecording' : 'record');
  return [
    { name: 'record', label: recordWords, icon: 'record', act: toggleRecording },
    { name: 'save', label: api.text.find('save'), icon: 'blocks', act: slider.saveAsAction },
  ];
}

// The words at the foot: what plays, that it records, what was written, or how to move the sliders.
function statusWords(
  api: PluginApi,
  player: SliderPlayer,
  isRecording: boolean,
  slider: PitchSlider,
): string {
  const find = (key: string) => api.text.find(key);
  const { playing } = player;
  if (playing?.what === 'recording') return find('playingRecording');
  if (playing !== undefined) {
    return find('playingStatus').replace('{number}', String(playing.step + 1));
  }
  if (isRecording) return find('recording');
  return find(slider.written ?? 'hint');
}

/** How far the arrow keys and the buttons move a slider. */
function StepChoices({ api, slider }: { api: PluginApi; slider: PitchSlider }): ReactNode {
  const label = api.text.find('stepSize');
  return (
    <div className="pitch-slider-steps">
      <span aria-hidden="true">{label}</span>
      <ToolChoices
        label={label}
        choices={STEP_CHOICES.map((steps) => ({
          value: String(steps),
          label: api.text.find(`stepSizes.${String(steps)}`),
        }))}
        chosen={String(slider.stepsPerOctave)}
        onChoose={(value) => {
          slider.chooseSteps(Number(value));
        }}
      />
    </div>
  );
}

type SlidersProps = {
  api: PluginApi;
  slider: PitchSlider;
  player: SliderPlayer;
  recorder: Recorder;
};

function Sliders({ api, slider, player, recorder }: SlidersProps): ReactNode {
  const { playing } = player;
  const soundingIndex = playing?.what === 'sliders' ? playing.step : undefined;
  return (
    <div className="pitch-slider-sliders">
      {slider.frequencies.map((hz, index) => (
        <SliderColumn
          key={index}
          api={api}
          number={index + 1}
          hz={hz}
          startingHz={slider.setup[index] ?? hz}
          stepsPerOctave={slider.stepsPerOctave}
          isSounding={soundingIndex === index}
          hands={recorder.hands}
          setHz={(changed) => {
            slider.setFrequency(index, changed);
          }}
        />
      ))}
    </div>
  );
}

/** The Pitch Slider: a slider for each hertz block, to hear frequencies, record slides, and write either as blocks. */
export function SliderView(props: ToolProps): ReactNode {
  const { api } = props;
  const slider = usePitchSlider(props);
  const player = useSliderPlayer(api);
  const recorder = useSlideRecorder(api, slider.keepRecording);
  useUnsavedWork(props.toolWindow, recorder.isRecording);
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={playAction(api, player, slider)}
        others={otherActions(api, recorder, slider)}
      />
      <div className="rbs-tool-recipe-body pitch-slider-body">
        <StepChoices api={api} slider={slider} />
        <Sliders {...{ api, slider, player, recorder }} />
        <RecordedSlides
          find={(key) => api.text.find(key)}
          steps={slider.recording}
          isUpdate={slider.isUpdate}
          play={() => {
            const sixteenth = beatSeconds(api, SIXTEENTH_BEATS);
            player.play('recording', recordingPreview(slider.recording, sixteenth));
          }}
          makeBlocks={slider.makeSlides}
          remove={() => {
            slider.keepRecording([]);
          }}
        />
      </div>
      <ToolStatusLine words={statusWords(api, player, recorder.isRecording, slider)} />
    </div>
  );
}
