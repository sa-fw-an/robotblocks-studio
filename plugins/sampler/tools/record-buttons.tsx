import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { RecordedClip, SoundMicService } from '../../sound/services';
import { chooseFileStep } from '../sampler-edits';
import type { ControlProps } from './sample-controls';

type RecordState = 'idle' | 'recording' | 'refused' | 'not-kept';

// Keeps the clip's bytes in this browser, then makes it the sample's file with one edit step (05 §3.4).
async function keepClip(props: ControlProps, clip: RecordedClip): Promise<void> {
  const { api, top } = props;
  const name = `recording.${clip.type.split('/')[1] ?? 'webm'}`;
  const asset = await api.assets.store({ name, type: clip.type, bytes: clip.bytes });
  api.program.apply(chooseFileStep(api.program.read(), top, asset));
}

async function stopAndKeep(props: ControlProps, mic: SoundMicService): Promise<RecordState> {
  const clip = await mic.stopRecording();
  if (clip === undefined) return 'idle';
  // The store refuses a clip over its size limit; the user is told and can record a shorter one.
  return keepClip(props, clip).then(
    (): RecordState => 'idle',
    (): RecordState => 'not-kept',
  );
}

function RecordMessage({ props, state }: { props: ControlProps; state: RecordState }) {
  const { api } = props;
  if (state === 'recording') return <p role="status">{api.text.find('tool.recording')}</p>;
  if (state === 'refused') return <p role="alert">{api.text.find('tool.micRefused')}</p>;
  if (state === 'not-kept') return <p role="alert">{api.text.find('tool.refused')}</p>;
  return null;
}

/** Record and Stop, like v3's sampler: Stop makes the recording the sample's sound. */
export function RecordButtons(props: ControlProps): ReactNode {
  const mic = props.api.services.get<SoundMicService>('sound.mic');
  const [state, setState] = useState<RecordState>('idle');
  const isRecording = state === 'recording';
  // Closing the tool mid-recording lets go of the microphone and keeps nothing.
  useEffect(
    () => () => {
      void mic.stopRecording();
    },
    [mic],
  );
  return (
    <div className="sampler-preview">
      <button
        type="button"
        disabled={isRecording}
        onClick={() => {
          void mic.startRecording().then((isOn) => {
            setState(isOn ? 'recording' : 'refused');
          });
        }}
      >
        {props.api.text.find('tool.record')}
      </button>
      <button
        type="button"
        disabled={!isRecording}
        onClick={() => {
          setState('idle');
          void stopAndKeep(props, mic).then(setState);
        }}
      >
        {props.api.text.find('tool.stopRecording')}
      </button>
      <RecordMessage props={props} state={state} />
    </div>
  );
}
