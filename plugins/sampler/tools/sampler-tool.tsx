import type { ReactNode } from 'react';
import { useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { BlockId, PluginApi, Project, ToolProps } from '@rbs/plugin-api';
import type { SoundService } from '../../sound/services';
import { centerHz } from '../center-pitch';
import { readSample } from '../read-samples';
import type { Sample } from '../read-samples';
import { registerSamples } from '../register-samples';
import { addSamplerStep, findSampleBlock } from '../sampler-edits';
import { RecordButtons } from './record-buttons';
import { FileField, NameField, PitchFields } from './sample-controls';
import type { ControlProps } from './sample-controls';
import { TuningSection } from './tuning';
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

function NoSampler({ api }: { api: PluginApi }): ReactNode {
  return (
    <div className="sampler-tool rbs-tool-stack">
      <p>{api.text.find('tool.noSampler')}</p>
      <button
        type="button"
        onClick={() => {
          api.program.apply(addSamplerStep(api.program.read()));
        }}
      >
        {api.text.find('tool.addSampler')}
      </button>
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

function PreviewButtons({ api, sample }: ControlProps): ReactNode {
  const hz = centerHz(sample.pitch, sample.octave);
  return (
    <div className="sampler-preview">
      <button
        type="button"
        disabled={sample.asset === undefined}
        onClick={() => void playSample(api, sample)}
      >
        {api.text.find('tool.playSample')}
      </button>
      <button
        type="button"
        onClick={() => {
          const sound = api.services.get<SoundService>('sound');
          sound.playNow({ ...PREVIEW, instrument: REFERENCE_INSTRUMENT, hz });
        }}
      >
        {api.text.find('tool.playPitch')}
      </button>
    </div>
  );
}

/** The Sampler tool: upload or record a sound, set the pitch it was recorded at, and play it as an instrument. */
export function SamplerTool({ api, toolWindow }: ToolProps): ReactNode {
  useRedrawOnProjectChange(api);
  const project = api.program.read();
  const top = pickSampler(project, toolWindow.openedFrom);
  if (top === undefined) return <NoSampler api={api} />;
  const sampleId = findSampleBlock(project, top);
  const block = (sampleId === undefined ? undefined : project.blocks[sampleId]) ?? {
    name: 'sampler.sample-instrument',
  };
  const props: ControlProps = { api, top, sample: readSample(project, block) };
  return (
    <div className="sampler-tool rbs-tool-stack">
      <p>{api.text.find('tool.useIt').replace('{name}', props.sample.instrument)}</p>
      <NameField {...props} />
      <FileField {...props} />
      <RecordButtons {...props} />
      <PitchFields {...props} />
      <PreviewButtons {...props} />
      <TuningSection {...props} />
    </div>
  );
}
