import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  applyAndShow,
  Icon,
  ToolActions,
  ToolStatusLine,
  useRedrawOnProjectChange,
  useUnsavedWork,
} from '@rbs/plugin-api';
import type {
  BlockId,
  PluginApi,
  Project,
  ToolProps,
  ToolAction,
  ToolWindow,
  ToolStatusLineProps,
} from '@rbs/plugin-api';
import type { SoundService } from '../../sound/services';
import { centerHz } from '../center-pitch';
import { readSample } from '../read-samples';
import type { Sample } from '../read-samples';
import { registerSamples } from '../register-samples';
import { addSamplerStep, findSampleBlock } from '../sampler-edits';
import { FileField, NameField, PitchFields } from './sample-controls';
import type { ControlProps } from './sample-controls';
import { SampleWave } from './sample-wave';
import { TuningSection } from './tuning';
import { useRecorder } from './use-recorder';
import type { Recorder, RecordState } from './use-recorder';
import './sampler-tool.css';

const PREVIEW = { channel: 'preview', length: 1, volume: 80 };
// A plain tone at the sample's pitch, to tune the sample against by ear.
const REFERENCE_INSTRUMENT = 'sound.sine';

// The tool edits the sampler block that opened it; opened from the Tools list, the first one in the project.
function pickSampler(project: Project, openedFrom: BlockId | undefined): BlockId | undefined {
  if (openedFrom !== undefined && project.blocks[openedFrom]?.name === 'sampler.sampler') {
    return openedFrom;
  }
  return project.stacks.find((stack) => project.blocks[stack.top]?.name === 'sampler.sampler')?.top;
}

function NoSampler({ api, addSampler }: { api: PluginApi; addSampler: () => void }): ReactNode {
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={{
          name: 'add',
          label: api.text.find('tool.addSampler'),
          icon: 'plus',
          act: addSampler,
        }}
      />
      <div className="rbs-tool-recipe-body rbs-tool-empty">
        <Icon name="mic" />
        <p>{api.text.find('tool.noSampler')}</p>
      </div>
      <ToolStatusLine words={api.text.find('tool.noFile')} />
    </div>
  );
}

// The instrument is added once its file's bytes are read, so the preview waits for that.
async function playSample(api: PluginApi, sample: Sample): Promise<void> {
  await registerSamples(api);
  const hz = centerHz(sample.pitch, sample.octave);
  api.services
    .get<SoundService>('sound')
    .playNow({ ...PREVIEW, instrument: sample.instrument, hz });
}

function playPitch({ api, sample }: ControlProps): void {
  const hz = centerHz(sample.pitch, sample.octave);
  api.services
    .get<SoundService>('sound')
    .playNow({ ...PREVIEW, instrument: REFERENCE_INSTRUMENT, hz });
}

type SamplerPartsProps = ControlProps & {
  toolWindow: ToolWindow;
  isMade: boolean;
  clearMade: () => void;
};

// The status line: what recording is doing, that the sampler block was just made, or which instrument name plays the sample.
function statusLine(props: SamplerPartsProps, state: RecordState): ToolStatusLineProps {
  const find = (key: string) => props.api.text.find(key);
  if (state === 'recording') return { words: find('tool.recording') };
  if (state === 'refused') return { words: find('tool.micRefused'), isProblem: true };
  if (state === 'not-kept') return { words: find('tool.refused'), isProblem: true };
  if (props.isMade) return { words: find('tool.made') };
  return { words: find('tool.useIt').replace('{name}', props.sample.instrument) };
}

// The pitch the sound was recorded at, and a plain tone at that pitch to tune against.
function PitchCard(props: ControlProps): ReactNode {
  const find = (key: string) => props.api.text.find(key);
  return (
    <section role="group" aria-label={find('tool.pitch')} className="rbs-tool-card">
      <h3 className="rbs-tool-heading">{find('tool.pitch')}</h3>
      <PitchFields {...props} />
      <button
        type="button"
        className="sampler-play-pitch"
        onClick={() => {
          playPitch(props);
        }}
      >
        <Icon name="speaker" />
        {find('tool.playPitch')}
      </button>
    </section>
  );
}

// Record, then Stop, which makes the recording the sample's sound.
function recordActions(api: PluginApi, recorder: Recorder, clearMade: () => void): ToolAction[] {
  const isRecording = recorder.state === 'recording';
  return [
    {
      name: 'record',
      label: api.text.find('tool.record'),
      icon: 'mic',
      isDisabled: isRecording,
      act: () => {
        clearMade();
        recorder.start();
      },
    },
    {
      name: 'stop',
      label: api.text.find('tool.stopRecording'),
      icon: 'stop',
      isDisabled: !isRecording,
      act: recorder.stop,
    },
  ];
}

function SamplerParts(props: SamplerPartsProps): ReactNode {
  const { api, sample } = props;
  const find = (key: string) => api.text.find(key);
  const recorder = useRecorder(props);
  // A recording still going is lost when the window closes, so it asks first.
  useUnsavedWork(props.toolWindow, recorder.state === 'recording');
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={{
          name: 'play',
          label: find('tool.playSample'),
          icon: 'play',
          isDisabled: sample.asset === undefined,
          act: () => void playSample(api, sample),
        }}
        others={recordActions(api, recorder, props.clearMade)}
      />
      <div className="rbs-tool-recipe-body sampler-cards">
        <section role="group" aria-label={find('tool.sound')} className="rbs-tool-card">
          <h3 className="rbs-tool-heading">{find('tool.sound')}</h3>
          <NameField {...props} />
          <FileField {...props} />
          {props.sample.asset !== undefined && <SampleWave api={api} asset={props.sample.asset} />}
        </section>
        <PitchCard {...props} />
        <TuningSection {...props} />
      </div>
      <ToolStatusLine {...statusLine(props, recorder.state)} />
    </div>
  );
}

// Whether this window just made the sampler block. It lives in the whole tool, not its parts,
// so it lasts while the tool swaps to the new block.
function useAddSampler(api: PluginApi) {
  const [isMade, setIsMade] = useState(false);
  return {
    isMade,
    addSampler: () => {
      applyAndShow(api, addSamplerStep(api.program.read()));
      setIsMade(true);
    },
    clearMade: () => {
      setIsMade(false);
    },
  };
}

/** The Sampler tool: upload or record a sound, set the pitch it was recorded at, and play it as an instrument. */
export function SamplerTool({ api, toolWindow }: ToolProps): ReactNode {
  useRedrawOnProjectChange(api);
  const { isMade, addSampler, clearMade } = useAddSampler(api);
  const project = api.program.read();
  const top = pickSampler(project, toolWindow.openedFrom);
  if (top === undefined) return <NoSampler api={api} addSampler={addSampler} />;
  const sampleId = findSampleBlock(project, top);
  const block = (sampleId === undefined ? undefined : project.blocks[sampleId]) ?? {
    name: 'sampler.sample-instrument',
  };
  return (
    <SamplerParts
      api={api}
      toolWindow={toolWindow}
      top={top}
      sample={readSample(project, block)}
      isMade={isMade}
      clearMade={clearMade}
    />
  );
}
