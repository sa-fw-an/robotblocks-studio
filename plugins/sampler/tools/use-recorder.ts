import { useEffect, useState } from 'react';
import type { RecordedClip, SoundMicService } from '../../sound/services';
import { chooseFileStep } from '../sampler-edits';
import type { ControlProps } from './sample-controls';

/** Where recording is: not started, going, refused by the browser, or done but too big to keep. */
export type RecordState = 'idle' | 'recording' | 'refused' | 'not-kept';

// Keeps the clip's bytes in this browser, then makes it the sample's file with one edit step.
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

/** Record and Stop for the microphone: Stop makes the recording the sample's sound. */
export function useRecorder(props: ControlProps) {
  const mic = props.api.services.get<SoundMicService>('sound.mic');
  const [state, setState] = useState<RecordState>('idle');
  // Closing the tool mid-recording lets go of the microphone and keeps nothing.
  useEffect(
    () => () => {
      void mic.stopRecording();
    },
    [mic],
  );
  const start = () => {
    void mic.startRecording().then((isOn) => {
      setState(isOn ? 'recording' : 'refused');
    });
  };
  const stop = () => {
    setState('idle');
    void stopAndKeep(props, mic).then(setState);
  };
  return { state, start, stop };
}

/** Where recording is, and Record and Stop. */
export type Recorder = ReturnType<typeof useRecorder>;
